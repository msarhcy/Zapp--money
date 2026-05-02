import { db } from "../db/index.js";
import { metrics } from "../observability/metrics.js";
import { eventBus } from "../events/eventBus.js";
import { createTraceContext, runWithTrace } from "../observability/tracing.js";
import { globalFailureController } from "../resilience/failureController.js";
import { diagnoseSnapshot } from "./diagnosisEngine.js";
import { planRecovery, executeRecoveryActions } from "./recoveryOrchestrator.js";
import { applyAdaptiveTuning, computeSystemHealthScore } from "./tuningEngine.js";
import { safetyController, SYSTEM_MODES } from "./safetyController.js";

export async function buildSystemSnapshot() {
  const snap = metrics.snapshot();
  const c = snap.counters; const g = snap.gauges; const h = snap.histograms;
  const queue = Number(g['queue_depth_current:{}'] || 0);
  const dlqSize = Number(g['dlq_size:{}'] || 0);
  const completed = Number(c['settlements_completed_total:{}'] || 0);
  const failed = Number(c['settlements_failed_total:{}'] || 0);
  const retried = Number(c['settlements_retried_total:{}'] || 0);
  const blocked = Number(c['settlements_blocked_by_fraud_total:{}'] || 0);
  const total = Math.max(1, completed + failed);
  const latency = Number(h['settlement_latency_ms:{}']?.sum || 0) / Math.max(1, Number(h['settlement_latency_ms:{}']?.count || 1));
  const q = await db.query("SELECT COUNT(*)::int AS c FROM settlement_queue WHERE status IN ('PENDING','FAILED')");
  return {
    timestamp: new Date().toISOString(),
    settlement: { successRate: completed / total, latencyMs: latency, queueDepth: Math.max(queue, Number(q.rows[0].c||0)), retryRate: retried / total },
    fraud: { blockRate: blocked / total, avgRiskScore: Number(process.env.GOV_MAX_RISK_SCORE || 0.75) },
    ledger: { imbalanceDetected: Number(c['double_entry_failures_total:{}'] || 0) > 0 },
    infra: { dbLatency: Number(h['circuit_exec_ms:{"service":"db-writer","zone":"SETTLEMENT_ZONE"}']?.max || 0), eventBusLag: Number(h['event_emit_latency_ms:{"type":"settlement.processing"}']?.max || 0) },
    resilience: { circuitOpenCount: Number(c['circuit_open_total:{"service":"settlement-service","zone":"SETTLEMENT_ZONE"}'] || 0), globalMode: globalFailureController.mode, dlqSize },
  };
}

export class SelfHealingSystem {
  constructor({ intervalMs = 30000 } = {}) { this.intervalMs = intervalMs; this.timer = null; this.lastRecoveryAt = 0; }
  async cycle() {
    const trace = createTraceContext({});
    return runWithTrace(trace, async () => {
      const snapshot = await buildSystemSnapshot();
      eventBus.emit("SYSTEM_SNAPSHOT_TAKEN", { traceId: trace.traceId, timestamp: snapshot.timestamp, subsystem: "system", severity: "LOW", snapshot });
      const diagnosis = diagnoseSnapshot(snapshot);
      const score = computeSystemHealthScore(snapshot);
      if (diagnosis.rootCause.length) eventBus.emit("ANOMALY_DETECTED", { traceId: trace.traceId, timestamp: snapshot.timestamp, subsystem: diagnosis.affectedSubsystems.join(","), severity: diagnosis.severity, diagnosis, score });

      if (score < 30 && !safetyController.killSwitch) safetyController.activateKillSwitch("health_score_critical");
      if (Date.now() - this.lastRecoveryAt > 30000 && diagnosis.rootCause.length) {
        const actions = planRecovery(diagnosis);
        await executeRecoveryActions(actions, { traceId: trace.traceId });
        this.lastRecoveryAt = Date.now();
      }
      if (!safetyController.autoTuningPaused && safetyController.mode !== SYSTEM_MODES.SHUTDOWN) applyAdaptiveTuning(snapshot, { traceId: trace.traceId });

      globalFailureController.updateGlobalMode({ dbLatencyMs: snapshot.infra.dbLatency, queueBacklog: snapshot.settlement.queueDepth });
      if (score >= 75) eventBus.emit("SYSTEM_STABILIZED", { traceId: trace.traceId, timestamp: snapshot.timestamp, subsystem: "system", severity: "LOW", score });
      return { snapshot, diagnosis, score };
    });
  }
  start() { if (this.timer) return; this.timer = setInterval(() => this.cycle().catch(() => {}), this.intervalMs); }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
