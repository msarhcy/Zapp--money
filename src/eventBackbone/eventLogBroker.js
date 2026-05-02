import { globalEventStore } from "./globalEventStore.js";
import { partitionCoordinator } from "./partitionCoordinator.js";

export class EventLogBroker {
  constructor() { this.throughput = 0; }

  async publish({ transactionId, key, payload = {} }) {
    const partitionId = partitionCoordinator.hashToPartition(key || transactionId);
    const region = partitionCoordinator.regionForPartition(partitionId);
    const out = await globalEventStore.append({ transactionId, region, partitionId, payload, timestamp: new Date().toISOString() });
    if (!out.duplicate) this.throughput += 1;
    return out;
  }
}

export const eventLogBroker = new EventLogBroker();
