import crypto from "crypto";

export class EventcorePartitionCoordinator {
  constructor({ partitions = Number(process.env.EVENTCORE_PARTITIONS || 32) } = {}) { this.partitions = Math.max(1, partitions); }
  partitionForKey(partitionKey) {
    const h = crypto.createHash("sha256").update(String(partitionKey)).digest();
    return h.readUInt32BE(0) % this.partitions;
  }
  setPartitionCount(n) { this.partitions = Math.max(1, Number(n)); }
}

export const eventcorePartitionCoordinator = new EventcorePartitionCoordinator();
