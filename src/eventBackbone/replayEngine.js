export class ReplayEngine {
  constructor({ logStore }) { this.logStore = logStore; }

  async replayPartition(partition, fromOffset = 0, handler = async () => {}) {
    const events = await this.logStore.readPartition(partition);
    for (const e of events) if (e.offset >= fromOffset) await handler(e);
    return events.filter((e) => e.offset >= fromOffset).length;
  }

  async replayByKey(partition, key, handler = async () => {}) {
    const events = await this.logStore.readPartition(partition);
    const filtered = events.filter((e) => e.key === key);
    for (const e of filtered) await handler(e);
    return filtered.length;
  }
}
