import { eventBus } from "../events/eventBus.js";
import { logger } from "../observability/logger.js";
import { metrics } from "../observability/metrics.js";
import { predictFailureRisk } from "./circuitBreaker.js";
import { systemState } from "../governance/systemState.js";

const GLOBAL_MODES = Object.freeze({ NORMAL: "NORMAL", DEGRADED: "DEGRADED", FAILSAFE: "FAILSAFE", SHUTDOWN: "SHUTDOWN" });

class FailureController {
  constructor() {
    this.mode = GLOBAL_MODES.NORMAL;
    this.breakers = new Map();
    this.injectedFailures = new Map();
    this.killSwitchActive = false;
  }

  registerBreaker(breaker) { this.breakers.set(breaker.name, breaker); }

  computeHealthScore(input = {}) {
    const failures = [...this.breakers.values()].reduce((n, b) => n + b.state.failures, 0);
    const calls = [...this.breakers.values()].reduce((n, b) => n + b.state.calls, 0);
    const failureRate = calls ? failures / calls : 0;
    const risk = predictFailureRisk({ failureRate, latencyMs: input.dbLatencyMs || 0, backlog: input.queueBacklog || 0 });
    return { score: 1 - risk, failureRate, risk };
  }

  updateGlobalMode(input = {}) {
    const { risk, failureRate } = this.computeHealthScore(input);
    const prev = this.mode;
    if (this.killSwitchActive || risk > 0.85) this.mode = GLOBAL_MODES.SHUTDOWN;
    else if (risk > 0.7) this.mode = GLOBAL_MODES.FAILSAFE;
    else if (risk > 0.45) this.mode = GLOBAL_MODES.DEGRADED;
    else this.mode = GLOBAL_MODES.NORMAL;

    metrics.set("global_failure_risk", risk);
    if (prev !== this.mode) {
      const eventName = this.mode === GLOBAL_MODES.DEGRADED ? "GLOBAL_DEGRADED" : this.mode === GLOBAL_MODES.FAILSAFE ? "GLOBAL_FAILSAFE" : "GLOBAL_MODE_NORMAL";
      eventBus.emit(eventName, { service: "global", zone: "GLOBAL", failureRate, mode: this.mode, timestamp: new Date().toISOString() });
      logger.warn("GLOBAL_MODE_CHANGED", { from: prev, to: this.mode, failureRate, risk });
      if ([GLOBAL_MODES.FAILSAFE, GLOBAL_MODES.SHUTDOWN].includes(this.mode)) systemState.setMode(systemState.MODES.READ_ONLY, "resilience_failsafe");
      if (this.mode === GLOBAL_MODES.NORMAL) systemState.setMode(systemState.MODES.NORMAL, "resilience_recovered");
    }
    return this.mode;
  }

  isWriteAllowed() { return ![GLOBAL_MODES.FAILSAFE, GLOBAL_MODES.SHUTDOWN].includes(this.mode); }

  injectFailure({ service, rate = 1 }) { this.injectedFailures.set(service, rate); }
  shouldFail(service) { return Math.random() < Number(this.injectedFailures.get(service) || 0); }

  killSwitch = {
    activate: (reason = "manual") => {
      this.killSwitchActive = true;
      this.updateGlobalMode({});
      eventBus.emit("SERVICE_THROTTLED", { service: "global", zone: "GLOBAL", reason, timestamp: new Date().toISOString() });
    },
    deactivate: () => { this.killSwitchActive = false; this.updateGlobalMode({}); },
  };
}

export const globalFailureController = new FailureController();
