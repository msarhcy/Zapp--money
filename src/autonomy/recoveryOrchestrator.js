import { eventBus } from "../events/eventBus.js";
import { logger } from "../observability/logger.js";
import { globalFailureController } from "../resilience/failureController.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import { safetyController, SYSTEM_MODES } from "./safetyController.js";

const actionLedger = new Set();

function actionKey(a) { return `${a.type}:${a.target}:${JSON.stringify(a.params || {})}`; }

export async function executeRecoveryActions(actions = [], { traceId } = {}) {
  const executed = [];
  for (const action of actions) {
    const key = actionKey(action);
    if (actionLedger.has(key)) continue;
    if (!globalFailureController.isWriteAllowed() && action.type !== "FAILSAFE") continue;
    const allowed = systemGovernor.canExecute({ amount: 0, risk: 0, type: `recovery_${action.type.toLowerCase()}` });
    if (!allowed.ok) continue;

    if (action.type === "THROTTLE" && action.target === "settlement") process.env.SETTLEMENT_WORKER_CONCURRENCY = String(action.params?.concurrency || 2);
    if (action.type === "PAUSE" && action.target === "settlement") process.env.SETTLEMENT_AUTOPAUSE = "1";
    if (action.type === "FAILSAFE") safetyController.setMode(SYSTEM_MODES.FAILSAFE, "recovery_action");
    if (action.type === "RESTART") eventBus.emit("SERVICE_THROTTLED", { service: action.target, zone: "RECOVERY", reason: "restart_requested", traceId });

    actionLedger.add(key);
    executed.push(action);
    eventBus.emit("RECOVERY_TRIGGERED", { traceId, subsystem: action.target, severity: "HIGH", action, timestamp: new Date().toISOString() });
    logger.warn("RECOVERY_ACTION_EXECUTED", { traceId, action });
  }
  return executed;
}

export function planRecovery(diagnosis) {
  const actions = [];
  if (diagnosis.rootCause.includes("DB_LATENCY_SPIKE")) actions.push({ type: "THROTTLE", target: "settlement", params: { concurrency: 3 } });
  if (diagnosis.rootCause.includes("QUEUE_BACKPRESSURE")) actions.push({ type: "RESTART", target: "settlement", params: {} });
  if (diagnosis.rootCause.includes("FRAUD_STORM")) actions.push({ type: "PAUSE", target: "fraud", params: { mode: "rules-only" } });
  if (diagnosis.rootCause.includes("LEDGER_IMBALANCE")) actions.push({ type: "FAILSAFE", target: "system", params: {} });
  return actions;
}
