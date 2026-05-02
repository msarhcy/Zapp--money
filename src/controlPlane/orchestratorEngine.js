import { eventBus } from "../events/eventBus.js";
import { logger } from "../observability/logger.js";

export class OrchestratorEngine {
  constructor({ workerPool, replayEngine, selfHealingSystem, safetyController, globalFailureController } = {}) {
    this.workerPool = workerPool;
    this.replayEngine = replayEngine;
    this.selfHealingSystem = selfHealingSystem;
    this.safetyController = safetyController;
    this.globalFailureController = globalFailureController;
  }

  async applyDecision(decision, ctx = {}) {
    if (!decision) return { applied: false };
    const traceId = ctx.traceId || null;

    switch (decision.type) {
      case "SCALE_DOWN":
        process.env.SETTLEMENT_WORKER_CONCURRENCY = String(Math.max(2, Number(process.env.SETTLEMENT_WORKER_CONCURRENCY || 8) - 1));
        eventBus.emit("SYSTEM_SCALED", { traceId, direction: "down", reason: decision.reason });
        break;
      case "SCALE_UP":
        process.env.SETTLEMENT_WORKER_CONCURRENCY = String(Math.min(20, Number(process.env.SETTLEMENT_WORKER_CONCURRENCY || 8) + 1));
        eventBus.emit("SYSTEM_SCALED", { traceId, direction: "up", reason: decision.reason });
        break;
      case "THROTTLE":
        process.env.SETTLEMENT_POLL_INTERVAL_MS = String(Math.min(2000, Number(process.env.SETTLEMENT_POLL_INTERVAL_MS || 150) + 100));
        eventBus.emit("SYSTEM_THROTTLED", { traceId, reason: decision.reason });
        break;
      case "PAUSE_FRAUD_ML":
        process.env.FRAUD_MODE = "RULES_ONLY";
        break;
      case "TRIGGER_REPLAY":
        await this.replayEngine?.replayBatch({ limit: 20, mode: "SAFE_REPLAY" });
        break;
      case "FAILSAFE":
        this.safetyController?.activateKillSwitch(decision.reason || "control_plane_failsafe");
        eventBus.emit("SYSTEM_FAILSAFE_ACTIVATED", { traceId, reason: decision.reason });
        break;
      default:
        return { applied: false };
    }

    logger.warn("CONTROL_PLANE_DECISION_APPLIED", { traceId, decision });
    return { applied: true, decision };
  }
}
