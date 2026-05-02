import crypto from "crypto";
import { PartitionCoordinator } from "./partitionCoordinator.js";
import { EventLogStore } from "./eventLogStore.js";

export class EventBroker {
  constructor({ coordinator = new PartitionCoordinator(), logStore = new EventLogStore() } = {}) {
    this.coordinator = coordinator;
    this.logStore = logStore;
    this.offsets = new Map();
  }

  nextOffset(partition) {
    const n = (this.offsets.get(partition) ?? -1) + 1;
    this.offsets.set(partition, n);
    return n;
  }

  async publish({ key, type, payload }) {
    const partition = this.coordinator.partitionForKey(key);
    const event = {
      id: crypto.randomUUID(),
      key,
      type,
      payload,
      timestamp: new Date().toISOString(),
      partition,
      offset: this.nextOffset(partition),
    };
    await this.logStore.append(event);
    return event;
  }
}
