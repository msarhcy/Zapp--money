import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { getGlobalState, updateGlobalState } from "./globalStateStore.js";
import { evaluatePolicy } from "./policyEngine.js";
import { blockIfViolation } from "./invariantGuard.js";
import { CoordinationBus } from "./coordinationBus.js";

export class ControlPlaneEngine {
  constructor({ selfHealingSystem, replayEngine, failureController, intervalMs = 8000 } = {}) {
    this.selfHealingSystem = selfHealingSystem;
    this.replayEngine = replayEngine;
    this.failureController = failureController;
    this.intervalMs = intervalMs;
    this.timer = null;
    this.coord = new CoordinationBus();
    this.recoveryLoopCount = 0;
  }

  async evaluate(snapshot) {
    const state = await getGlobalState();
    const actions = [];
    if (snapshot.resilience.dlqSize > 600) actions.push({ type: "PAUSE_SETTLEMENT", reason: "DLQ_EXPLOSION" });
    if (snapshot.infra.dbLatency > 1500) actions.push({ type: "DEGRADE", reason: "DB_SLOW" });
    if (snapshot.ledger.imbalanceDetected) actions.push({ type: "SHUTDOWN", reason: "LEDGER_DRIFT" });
    if (this.recoveryLoopCount > 10) actions.push({ type: "THROTTLE_HEALING", reason: "RUNAWAY_SELF_HEALING" });
    return { state, actions };
  }

  async applyAction(action) {
    const state = await getGlobalState();
    if (action.type === "PAUSE_SETTLEMENT") {
      await updateGlobalState({ settlementMode: "PAUSED", systemMode: state.systemMode === "NORMAL" ? "DEGRADED" : state.systemMode });
    } else if (action.type === "DEGRADE") {
      await updateGlobalState({ systemMode: "DEGRADED", fraudMode: "AGGRESSIVE" });
    } else if (action.type === "SHUTDOWN") {
      await updateGlobalState({ systemMode: "SHUTDOWN", settlementMode: "PAUSED", replayMode: "MANUAL" });
      metrics.inc("system_shutdown_triggered");
      eventBus.emit("SYSTEM_SHUTDOWN_TRIGGERED", { reason: action.reason, timestamp: new Date().toISOString() });
    } else if (action.type === "THROTTLE_HEALING") {
      this.selfHealingSystem?.stop?.();
    }
    metrics.inc("control_plane_mode_changes_total");
    eventBus.emit("SYSTEM_MODE_CHANGED", { action, timestamp: new Date().toISOString() });
  }

  async controlLoop(snapshotProvider) {
    await blockIfViolation();
    const snapshot = await snapshotProvider();
    const state = await getGlobalState();

    this.coord.syncState("us-east", state);
    this.coord.syncState("eu-west", { ...state, version: state.version - 1 });
    const converged = this.coord.resolveSplitBrain();
    if (converged?.version !== state.version) await updateGlobalState(converged, state.version);

    const policy = evaluatePolicy("SETTLEMENT_EXECUTE", { ledgerImbalance: snapshot.ledger.imbalanceDetected, systemMode: state.systemMode });
    if (!policy.allowed) return { blocked: true, reason: policy.reason };

    const { actions } = await this.evaluate(snapshot);
    if (actions[0]) await this.applyAction(actions[0]);
    return { blocked: false, action: actions[0] || null };
  }

  start(snapshotProvider) {
    if (this.timer) return;
    this.timer = setInterval(() => this.controlLoop(snapshotProvider).catch(() => {}), this.intervalMs);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
}
