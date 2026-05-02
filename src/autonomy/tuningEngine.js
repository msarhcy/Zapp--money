import { eventBus } from "../events/eventBus.js";
import { logger } from "../observability/logger.js";

export function computeSystemHealthScore(snapshot) {
  const latencyPenalty = Math.min(35, snapshot.settlement.latencyMs / 80);
  const fraudPenalty = Math.min(20, snapshot.fraud.blockRate * 50);
  const queuePenalty = Math.min(20, snapshot.settlement.queueDepth / 150);
  const ledgerPenalty = snapshot.ledger.imbalanceDetected ? 30 : 0;
  const successBoost = Math.min(40, snapshot.settlement.successRate * 40);
  return Math.max(0, Math.min(100, 60 + successBoost - latencyPenalty - fraudPenalty - queuePenalty - ledgerPenalty));
}

export function applyAdaptiveTuning(snapshot, { traceId }) {
  const changes = [];
  const currentConcurrency = Number(process.env.SETTLEMENT_WORKER_CONCURRENCY || 8);
  if (snapshot.settlement.latencyMs > 1500 && currentConcurrency > 2) {
    const next = Math.max(2, currentConcurrency - 1);
    process.env.SETTLEMENT_WORKER_CONCURRENCY = String(next);
    changes.push({ parameter: "SETTLEMENT_WORKER_CONCURRENCY", value: next });
  } else if (snapshot.settlement.successRate > 0.98 && snapshot.settlement.queueDepth > 200 && currentConcurrency < 20) {
    const next = Math.min(20, currentConcurrency + 1);
    process.env.SETTLEMENT_WORKER_CONCURRENCY = String(next);
    changes.push({ parameter: "SETTLEMENT_WORKER_CONCURRENCY", value: next });
  }
  if (snapshot.fraud.blockRate > 0.3) {
    const next = Math.min(0.95, Number(process.env.GOV_MAX_RISK_SCORE || 0.75) - 0.03);
    process.env.GOV_MAX_RISK_SCORE = String(next);
    changes.push({ parameter: "GOV_MAX_RISK_SCORE", value: next });
  }
  for (const c of changes) {
    eventBus.emit("AUTO_TUNE_APPLIED", { traceId, subsystem: "autonomy", severity: "MEDIUM", change: c, timestamp: new Date().toISOString() });
    logger.info("AUTO_TUNE_APPLIED", { traceId, ...c });
  }
  return changes;
}
