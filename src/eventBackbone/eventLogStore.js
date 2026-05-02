import { promises as fs } from "fs";
import path from "path";

export class EventLogStore {
  constructor({ dir = path.resolve(process.cwd(), "data/event-log"), segmentSize = 10000 } = {}) {
    this.dir = dir;
    this.segmentSize = segmentSize;
  }

  async init() { await fs.mkdir(this.dir, { recursive: true }); }

  segmentFile(partition, offset) {
    const segment = Math.floor(offset / this.segmentSize).toString().padStart(6, "0");
    return path.join(this.dir, `p${partition}-log-${segment}.jsonl`);
  }

  async append(event) {
    await this.init();
    const file = this.segmentFile(event.partition, event.offset);
    await fs.appendFile(file, `${JSON.stringify(event)}\n`, "utf8");
  }

  async readPartition(partition) {
    await this.init();
    const files = (await fs.readdir(this.dir)).filter((f) => f.startsWith(`p${partition}-log-`)).sort();
    const events = [];
    for (const f of files) {
      const lines = (await fs.readFile(path.join(this.dir, f), "utf8")).trim().split("\n").filter(Boolean);
      for (const line of lines) events.push(JSON.parse(line));
    }
    return events;
  }
}
