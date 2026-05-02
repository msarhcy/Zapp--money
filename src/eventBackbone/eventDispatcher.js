export class EventDispatcher {
  constructor({ consumerGroups, offsetStore, maxQueueDepth = 10000 } = {}) {
    this.consumerGroups = consumerGroups;
    this.offsetStore = offsetStore;
    this.maxQueueDepth = maxQueueDepth;
    this.queueDepth = 0;
  }

  async dispatch(groupId, event) {
    if (this.queueDepth > this.maxQueueDepth) throw new Error("BACKPRESSURE");
    this.queueDepth += 1;
    try {
      const handler = this.consumerGroups.handlerFor(groupId, event.partition);
      if (!handler) return false;
      const last = this.offsetStore.get(groupId, event.partition);
      if (event.offset <= last) return true;
      await handler(event);
      this.offsetStore.commit(groupId, event.partition, event.offset);
      return true;
    } finally {
      this.queueDepth = Math.max(0, this.queueDepth - 1);
    }
  }
}
