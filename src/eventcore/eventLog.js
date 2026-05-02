import crypto from "crypto";

export class EventLog {
  constructor({ coordinator, region = process.env.REGION || "global" } = {}) {
    this.coordinator = coordinator;
    this.region = region;
    this.events = new Map();
    this.offsets = new Map();
    this.metrics = { events_written_total: 0, events_failed_total: 0 };
  }

  append({ type, payload = {}, partitionKey, timestamp = new Date().toISOString() }) {
    const partition = this.coordinator.partitionForKey(partitionKey);
    const offset = (this.offsets.get(partition) ?? -1) + 1;
    this.offsets.set(partition, offset);
    const body = { type, payload, timestamp, region: this.region, partitionKey, partition, offset };
    const checksum = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex");
    const id = crypto.createHash("sha256").update(`${partitionKey}|${offset}|${checksum}`).digest("hex");
    const event = Object.freeze({ id, ...body, checksum });
    if (!this.events.has(partition)) this.events.set(partition, []);
    this.events.get(partition).push(event);
    this.metrics.events_written_total += 1;
    return event;
  }

  readPartition(partition, fromOffset = 0) {
    return (this.events.get(partition) || []).filter((e) => e.offset >= fromOffset);
  }

  replayAll() {
    return [...this.events.values()].flat().sort((a, b) => (a.partition - b.partition) || (a.offset - b.offset));
  }
}
