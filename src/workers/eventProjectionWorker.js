import { eventLog } from "../eventStore/eventLog.js";
import { materialize } from "../views/materializedStateEngine.js";

export class EventProjectionWorker {
  constructor({ partitions = 32 } = {}) { this.partitions = partitions; this.running = false; }
  async runOnce() {
    const events = [];
    for (let p = 0; p < this.partitions; p += 1) {
      const part = await eventLog.readPartition(p).catch(() => []);
      events.push(...part);
    }
    events.sort((a, b) => a.globalOffset - b.globalOffset);
    return materialize(events);
  }
  async start(intervalMs = 2000) { if (this.running) return; this.running = true; while (this.running) { await this.runOnce(); await new Promise((r) => setTimeout(r, intervalMs)); } }
  stop() { this.running = false; }
}
