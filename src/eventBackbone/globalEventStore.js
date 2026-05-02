import crypto from "crypto";
import { EventLogStore } from "./eventLogStore.js";

export class GlobalEventStore {
  constructor({ store = new EventLogStore({ dir: process.env.GLOBAL_EVENT_LOG_DIR || "data/global-event-store", segmentSize: 50000 }) } = {}) {
    this.store = store;
    this.seen = new Set();
    this.partitionOffsets = new Map();
  }

  deterministicEventId({ transactionId, region, partitionId, payload, timestamp }) {
    return crypto.createHash("sha256").update(`${transactionId}|${region}|${partitionId}|${timestamp}|${JSON.stringify(payload)}`).digest("hex");
  }

  nextOffset(partitionId) {
    const n = (this.partitionOffsets.get(partitionId) ?? -1) + 1;
    this.partitionOffsets.set(partitionId, n);
    return n;
  }

  async append(eventInput) {
    const timestamp = eventInput.timestamp || new Date().toISOString();
    const eventId = eventInput.eventId || this.deterministicEventId({ ...eventInput, timestamp });
    if (this.seen.has(eventId)) return { duplicate: true, eventId };
    const event = {
      eventId,
      transactionId: eventInput.transactionId,
      region: eventInput.region,
      partitionId: eventInput.partitionId,
      timestamp,
      payload: Object.freeze({ ...(eventInput.payload || {}) }),
      offset: this.nextOffset(eventInput.partitionId),
    };
    Object.freeze(event);
    await this.store.append({ ...event, partition: event.partitionId });
    this.seen.add(eventId);
    return { duplicate: false, event };
  }
}

export const globalEventStore = new GlobalEventStore();
