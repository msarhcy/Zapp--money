import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemState } from "./systemState.js";

let highRiskCount = 0;
const THRESHOLD = Number(process.env.KILL_SWITCH_FRAUD_THRESHOLD || 15);

function trigger(reason) {
  systemState.setMode(systemState.MODES.FREEZE_ALL, reason);
  eventBus.emit(EVENT_TYPES.SYSTEM_EMERGENCY_TRIGGERED, { reason, timestamp: new Date().toISOString() });
}

export function initKillSwitch() {
  eventBus.on(EVENT_TYPES.FRAUD_ALERT_HIGH_RISK, () => {
    highRiskCount += 1;
    if (highRiskCount >= THRESHOLD) trigger("fraud_spike");
  });
}

export const killSwitch = { trigger };
