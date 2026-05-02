import { metrics } from "../observability/metrics.js";
import { eventBus } from "../events/eventBus.js";

export const RULES = Object.freeze([
  "NO_SETTLEMENT_IF_LEDGER_IMBALANCE",
  "NO_CONSENSUS_IF_SPLIT_BRAIN",
  "NO_REPLAY_IF_SYSTEM_CRITICAL",
]);

export function evaluatePolicy(action, context = {}) {
  let blocked = false; let reason = null;
  if (action === "SETTLEMENT_EXECUTE" && context.ledgerImbalance) { blocked = true; reason = RULES[0]; }
  if (action === "CONSENSUS_START" && context.splitBrain) { blocked = true; reason = RULES[1]; }
  if (action === "REPLAY_COMMIT" && ["CRITICAL", "SHUTDOWN"].includes(context.systemMode)) { blocked = true; reason = RULES[2]; }
  if (blocked) {
    metrics.inc("policy_blocks_total");
    eventBus.emit("POLICY_BLOCKED_ACTION", { action, reason, timestamp: new Date().toISOString() });
  }
  return { allowed: !blocked, reason };
}
