export class ConsumerGroups {
  constructor() {
    this.groups = new Map([
      ["settlement-engine", { handlers: [], offsets: new Map() }],
      ["fraud-engine", { handlers: [], offsets: new Map() }],
      ["ledger-sync", { handlers: [], offsets: new Map() }],
      ["analytics", { handlers: [], offsets: new Map() }],
    ]);
  }

  register(group, handler) { this.groups.get(group)?.handlers.push(handler); }

  async consume(group, event) {
    const g = this.groups.get(group); if (!g) return;
    const last = g.offsets.get(event.partitionId) ?? -1;
    if (event.offset <= last) return;
    for (const h of g.handlers) await h(event);
    g.offsets.set(event.partitionId, event.offset);
  }

  lag(group, partitionId, latestOffset) {
    const current = this.groups.get(group)?.offsets.get(partitionId) ?? -1;
    return Math.max(0, latestOffset - current);
  }

  setOffset(group, partitionId, offset) { this.groups.get(group)?.offsets.set(partitionId, offset); }
}

export const consumerGroups = new ConsumerGroups();
