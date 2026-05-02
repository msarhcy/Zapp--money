import { EventEmitter } from "events";
import { metrics } from "./metrics.js";
import { injectTrace } from "./tracing.js";

export const observabilityStream = new EventEmitter();

export function instrumentEventEmit(rawEmit, { sampleRate = 1 } = {}) {
  return function emit(type, payload = {}, options = {}) {
    const sampled = Math.random() <= sampleRate;
    const startedAt = Date.now();
    const tracedPayload = injectTrace(payload);
    const tracedOptions = injectTrace(options);

    rawEmit.call(this, type, tracedPayload, tracedOptions);

    if (sampled) {
      const latencyMs = Date.now() - startedAt;
      metrics.observe("event_emit_latency_ms", latencyMs, { type });
      observabilityStream.emit("event.emitted", { type, payload: tracedPayload, latencyMs, timestamp: new Date().toISOString() });
    }
  };
}
