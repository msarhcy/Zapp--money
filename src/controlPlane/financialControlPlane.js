import { eventBus } from "../events/eventBus.js";
import { createTraceContext, runWithTrace } from "../observability/tracing.js";
import { computeSystemHealthScore } from "../autonomy/tuningEngine.js";
import { computeFinancialIntegrityScore } from "../finance/financialConsistencyLayer.js";
import { buildSystemSnapshot } from "../autonomy/selfHealingSystem.js";
import { OrchestratorEngine } from "./orchestratorEngine.js";

export const SYSTEM_STATE = Object.freeze({ NORMAL: "NORMAL", DEGRADED: "DEGRADED", STRESSED: "STRESSED", FAILSAFE: "FAILSAFE", EMERGENCY_LOCKDOWN: "EMERGENCY_LOCKDOWN" });

export function evaluateSystemHealth(snapshot, scoreParts) {
  const reasons = [];
  if (snapshot.ledger.imbalanceDetected) reasons.push("LEDGER_IMBALANCE");
  if (snapshot.infra.dbLatency > 1200) reasons.push("DB_SLOWDOWN");
  if (snapshot.fraud.blockRate > 0.35) reasons.push("FRAUD_SPIKE");
  if (snapshot.resilience.dlqSize > 500) reasons.push("DLQ_OVERFLOW");
  if (snapshot.settlement.latencyMs > 1800) reasons.push("SETTLEMENT_LATENCY_HIGH");

  let state = SYSTEM_STATE.NORMAL;
  if (reasons.includes("LEDGER_IMBALANCE")) state = SYSTEM_STATE.FAILSAFE;
  else if (scoreParts.globalScore < 35) state = SYSTEM_STATE.EMERGENCY_LOCKDOWN;
  else if (scoreParts.globalScore < 50) state = SYSTEM_STATE.FAILSAFE;
  else if (scoreParts.globalScore < 65) state = SYSTEM_STATE.STRESSED;
  else if (scoreParts.globalScore < 80) state = SYSTEM_STATE.DEGRADED;

  const recommendedActions = [];
  if (state === SYSTEM_STATE.DEGRADED) recommendedActions.push({ type: "THROTTLE", reason: "degraded_mode" });
  if (state === SYSTEM_STATE.STRESSED) recommendedActions.push({ type: "SCALE_DOWN", reason: "stressed_mode" });
  if (state === SYSTEM_STATE.FAILSAFE) recommendedActions.push({ type: "FAILSAFE", reason: reasons[0] || "low_score" });
  if (reasons.includes("FRAUD_SPIKE")) recommendedActions.unshift({ type: "PAUSE_FRAUD_ML", reason: "fraud_spike" });
  if (reasons.includes("DLQ_OVERFLOW")) recommendedActions.unshift({ type: "TRIGGER_REPLAY", reason: "dlq_overflow" });

  return { state, score: scoreParts.globalScore, reasons, recommendedActions };
}

export class FinancialControlPlane {
  constructor({ selfHealingSystem, replayEngine, workerPool, safetyController, globalFailureController, intervalMs = 10000 } = {}) {
    this.selfHealingSystem = selfHealingSystem;
    this.intervalMs = intervalMs;
    this.timer = null;
    this.orchestrator = new OrchestratorEngine({ selfHealingSystem, replayEngine, workerPool, safetyController, globalFailureController });
    this.state = SYSTEM_STATE.NORMAL;
    this.lastStateChangeAt = 0;
  }

  async evaluateCycle() {
    const trace = createTraceContext({});
    return runWithTrace(trace, async () => {
      const snapshot = await buildSystemSnapshot();
      const financial = await computeFinancialIntegrityScore();
      const system = computeSystemHealthScore(snapshot);
      const fraudStability = Math.max(0, 100 - snapshot.fraud.blockRate * 100);
      const latencyScore = Math.max(0, 100 - snapshot.settlement.latencyMs / 20);
      const queueStability = Math.max(0, 100 - snapshot.settlement.queueDepth / 20);
      const globalScore = (financial * 0.4) + (system * 0.25) + (fraudStability * 0.15) + (latencyScore * 0.1) + (queueStability * 0.1);

      const evaluation = evaluateSystemHealth(snapshot, { globalScore, financial, system, fraudStability, latencyScore, queueStability });
      const prev = this.state;
      if (prev !== evaluation.state && Date.now() - this.lastStateChangeAt > 10000) {
        this.state = evaluation.state;
        this.lastStateChangeAt = Date.now();
        eventBus.emit("SYSTEM_STATE_CHANGED", { previousState: prev, newState: this.state, score: evaluation.score, traceId: trace.traceId, reason: evaluation.reasons.join(",") });
      }

      const decision = evaluation.recommendedActions[0] || null; // one decision per cycle
      if (decision) await this.orchestrator.applyDecision(decision, { traceId: trace.traceId });
      return { snapshot, evaluation };
    });
  }

  async emergencyOverride(reason) {
    if (this.timer) this.stop();
    await this.orchestrator.applyDecision({ type: "FAILSAFE", reason }, { traceId: createTraceContext({}).traceId });
    eventBus.emit("SYSTEM_RECOVERY_INITIATED", { previousState: this.state, newState: SYSTEM_STATE.FAILSAFE, score: 0, traceId: null, reason });
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.evaluateCycle().catch(() => {}), this.intervalMs);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
