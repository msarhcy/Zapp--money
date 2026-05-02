import crypto from "crypto";
import { EventLogStore } from "../eventBackbone/eventLogStore.js";
import { PartitionCoordinator } from "../eventBackbone/partitionCoordinator.js";

export class EventLog {
  constructor({ store = new EventLogStore({ dir: process.env.EVENT_LOG_DIR || "data/event-store", segmentSize: 50000 }), coordinator = new PartitionCoordinator() } = {}) {
    this.store = store;
    this.coordinator = coordinator;
    this.globalOffset = 0;
    this.partitionOffsets = new Map();
  }

  async append(type, payload = {}, key = payload.transactionId || payload.accountId || type) {
    const partition = this.coordinator.partitionForKey(key);
    const partitionOffset = (this.partitionOffsets.get(partition) ?? -1) + 1;
    this.partitionOffsets.set(partition, partitionOffset);
    const event = {
      id: crypto.randomUUID(),
      type,
      key,
      payload,
      partition,
      partitionOffset,
      globalOffset: this.globalOffset++,
      timestamp: new Date().toISOString(),
    };
    event.hash = crypto.createHash("sha256").update(JSON.stringify(event)).digest("hex");
    await this.store.append(event);
    return event;
  }

  async readPartition(partition) { return this.store.readPartition(partition); }
}

export const eventLog = new EventLog();
