import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { logger } from "../observability/logger.js";
import { injectTrace } from "../observability/tracing.js";

const STATES = Object.freeze({ CLOSED: "CLOSED", OPEN: "OPEN", HALF_OPEN: "HALF_OPEN" });

export function createCircuitBreaker({ name, zone = "GENERIC_ZONE", failureThreshold = 0.2, successThreshold = 3, timeoutMs = 10000, halfOpenMaxCalls = 2 } = {}) {
  const state = { mode: STATES.CLOSED, failures: 0, successes: 0, calls: 0, blocked: 0, lastChangeAt: Date.now(), coolOffMs: timeoutMs, halfOpenCalls: 0 };

  function emit(eventType, payload = {}) {
    const body = injectTrace({ service: name, zone, state: state.mode, failureRate: state.calls ? state.failures / state.calls : 0, timestamp: new Date().toISOString(), ...payload });
    eventBus.emit(eventType, body, { transactionId: body.transactionId });
  }

  function open(reason = "threshold") {
    state.mode = STATES.OPEN;
    state.lastChangeAt = Date.now();
    state.halfOpenCalls = 0;
    state.coolOffMs = Math.min(120000, Math.round(state.coolOffMs * 1.7));
    metrics.inc("circuit_open_total", 1, { service: name, zone });
    emit("CIRCUIT_OPENED", { reason });
  }

  function close() {
    state.mode = STATES.CLOSED;
    state.failures = 0;
    state.successes = 0;
    state.calls = 0;
    state.halfOpenCalls = 0;
    state.lastChangeAt = Date.now();
    state.coolOffMs = timeoutMs;
    emit("CIRCUIT_CLOSED");
  }

  function maybeHalfOpen() {
    if (state.mode === STATES.OPEN && Date.now() - state.lastChangeAt >= state.coolOffMs) {
      state.mode = STATES.HALF_OPEN;
      state.halfOpenCalls = 0;
      state.successes = 0;
      emit("CIRCUIT_HALF_OPEN");
    }
  }

  async function execute(fn, context = {}) {
    maybeHalfOpen();
    if (state.mode === STATES.OPEN) {
      state.blocked += 1;
      metrics.inc("circuit_blocked_total", 1, { service: name, zone });
      throw new Error(`${name}_CIRCUIT_OPEN`);
    }
    if (state.mode === STATES.HALF_OPEN && state.halfOpenCalls >= halfOpenMaxCalls) {
      state.blocked += 1;
      metrics.inc("circuit_blocked_total", 1, { service: name, zone });
      throw new Error(`${name}_CIRCUIT_HALF_OPEN_LIMIT`);
    }

    state.calls += 1;
    if (state.mode === STATES.HALF_OPEN) state.halfOpenCalls += 1;
    const started = Date.now();

    try {
      const result = await fn();
      state.successes += 1;
      metrics.observe("circuit_exec_ms", Date.now() - started, { service: name, zone });

      if (state.mode === STATES.HALF_OPEN && state.successes >= successThreshold) close();
      return result;
    } catch (error) {
      state.failures += 1;
      const failureRate = state.failures / Math.max(1, state.calls);
      metrics.inc("circuit_failure_total", 1, { service: name, zone });
      logger.error("CIRCUIT_EXEC_FAILED", { service: name, zone, error: error.message, failureRate, ...context });
      if (state.mode === STATES.HALF_OPEN || failureRate >= failureThreshold) open(error.message);
      throw error;
    }
  }

  return { execute, state, name, zone, STATES };
}

export function predictFailureRisk(serviceMetrics = {}) {
  const failureRate = Number(serviceMetrics.failureRate || 0);
  const latencyMs = Number(serviceMetrics.latencyMs || 0);
  const backlog = Number(serviceMetrics.backlog || 0);
  return Math.max(0, Math.min(1, (failureRate * 0.6) + (Math.min(latencyMs / 2000, 1) * 0.25) + (Math.min(backlog / 10000, 1) * 0.15)));
}
