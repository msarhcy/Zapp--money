import { EventEmitter } from "events";
import { logEvent } from "./eventLogger.js";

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
    const event = {
      type,
      payload,
      transactionId: options.transactionId || payload.transactionId || null,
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
