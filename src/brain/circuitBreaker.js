import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";

let active = false;
let failureWindow = [];
let fraudWindow = [];

const FAILURE_RATE_THRESHOLD = Number(process.env.BRAIN_FAILURE_RATE_THRESHOLD || 0.3);
const FRAUD_SPIKE_THRESHOLD = Number(process.env.BRAIN_FRAUD_SPIKE_THRESHOLD || 20);

function now() { return Date.now(); }

function trimWindow(window, ms = 10 * 60 * 1000) {
  const cutoff = now() - ms;
  return window.filter((t) => t >= cutoff);
}

function setActive(next, reason) {
  if (active === next) return;
  active = next;
  eventBus.emit(next ? EVENT_TYPES.SYSTEM_HALTED : EVENT_TYPES.SYSTEM_RECOVERED, {
    reason,
    timestamp: new Date().toISOString(),
  });
}

export const circuitBreaker = {
  isActive() { return active; },
  forceShadow(reason = "manual") { setActive(true, reason); },

  recordExecutionResult(success) {
    failureWindow = trimWindow(failureWindow);
    if (!success) failureWindow.push(now());
    const total = Math.max(1, failureWindow.length + 20);
    const failureRate = failureWindow.length / total;
    if (failureRate >= FAILURE_RATE_THRESHOLD) setActive(true, "high_failure_rate");
  },

  recordFraudSignal() {
    fraudWindow = trimWindow(fraudWindow);
    fraudWindow.push(now());
    if (fraudWindow.length >= FRAUD_SPIKE_THRESHOLD) setActive(true, "fraud_spike");
  },

  evaluateRecovery() {
    failureWindow = trimWindow(failureWindow);
    fraudWindow = trimWindow(fraudWindow);
    if (active && failureWindow.length === 0 && fraudWindow.length < Math.max(3, Math.floor(FRAUD_SPIKE_THRESHOLD / 4))) {
      setActive(false, "recovered");
    }
  },
};
