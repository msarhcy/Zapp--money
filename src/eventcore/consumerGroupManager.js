export class ConsumerGroupManager {
  constructor({ partitions = 32 } = {}) {
    this.partitions = partitions;
    this.groups = new Map();
    this.consumerLag = {};
  }

  register(groupId, consumerId, handler) {
    if (!this.groups.has(groupId)) this.groups.set(groupId, { consumers: new Map(), assignments: new Map(), offsets: new Map() });
    const g = this.groups.get(groupId);
    g.consumers.set(consumerId, handler);
    this.reassign(groupId);
  }

  unregister(groupId, consumerId) {
    const g = this.groups.get(groupId); if (!g) return;
    g.consumers.delete(consumerId);
    this.reassign(groupId);
  }

  reassign(groupId) {
    const g = this.groups.get(groupId); if (!g) return;
    const ids = [...g.consumers.keys()];
    g.assignments.clear();
    if (!ids.length) return;
    for (let p = 0; p < this.partitions; p += 1) g.assignments.set(p, ids[p % ids.length]);
  }

  async consume(groupId, event) {
    const g = this.groups.get(groupId); if (!g) return;
    const owner = g.assignments.get(event.partition);
    const h = g.consumers.get(owner);
    if (!h) return;
    const key = `${groupId}:${event.partition}`;
    const last = g.offsets.get(key) ?? -1;
    if (event.offset <= last) return;
    await h(event);
    g.offsets.set(key, event.offset);
    this.consumerLag[key] = 0;
  }
}
