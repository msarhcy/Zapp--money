import { EventEmitter } from "events";
import { logEvent } from "./eventLogger.js";
import { instrumentEventEmit } from "../observability/eventTelemetry.js";
import { injectTrace } from "../observability/tracing.js";

class EventBus {
  constructor() {
    this.emitter = new EventEmitter();
    this.redisPublisher = null;
  }

  setRedisPublisher(publisher) {
    this.redisPublisher = publisher;
  }

  on(type, handler) {
    this.emitter.on(type, handler);
  }

  emit(type, payload = {}, options = {}) {
    const tracedPayload = injectTrace(payload);
    const tracedOptions = injectTrace(options);
    const event = {
      type,
      payload: tracedPayload,
      transactionId: tracedOptions.transactionId || tracedPayload.transactionId || null,
      traceId: tracedPayload.traceId || tracedOptions.traceId || null,
    };

    setImmediate(() => {
      this.emitter.emit(type, event);

      logEvent(event).catch((error) => {
        console.error("event_stream insert failed", { type, error: error.message });
      });

      if (this.redisPublisher?.publish) {
        this.redisPublisher
          .publish(type, JSON.stringify(event))
          .catch((error) => console.error("redis publish failed", { type, error: error.message }));
      }
    });
  }
}

export const eventBus = new EventBus();


eventBus.emit = instrumentEventEmit(eventBus.emit.bind(eventBus), { sampleRate: Number(process.env.EVENT_SAMPLE_RATE || 1) });
