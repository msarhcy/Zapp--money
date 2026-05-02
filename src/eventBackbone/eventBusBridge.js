import { EventEmitter } from "events";
import { EventBroker } from "./eventBroker.js";
import { ConsumerGroupManager } from "./consumerGroup.js";
import { OffsetStore } from "./offsetStore.js";
import { EventDispatcher } from "./eventDispatcher.js";

class EventBusBridge {
  constructor() {
    this.emitter = new EventEmitter();
    this.broker = new EventBroker();
    this.groups = new ConsumerGroupManager();
    this.offsetStore = new OffsetStore();
    this.dispatcher = new EventDispatcher({ consumerGroups: this.groups, offsetStore: this.offsetStore });
  }

  on(type, handler) { this.emitter.on(type, handler); }

  async emit(type, payload = {}, options = {}) {
    const key = options.transactionId || payload.transactionId || payload.accountId || type;
    const event = await this.broker.publish({ key, type, payload });
    this.emitter.emit(type, { ...event, payload, transactionId: options.transactionId || payload.transactionId || null });
    return event;
  }
}

export const eventBusBridge = new EventBusBridge();
