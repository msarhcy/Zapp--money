export class ConsumerGroupManager {
  constructor() { this.groups = new Map(); }

  register(groupId, workerId, handler) {
    if (!this.groups.has(groupId)) this.groups.set(groupId, { workers: new Map(), heartbeats: new Map(), assignments: new Map() });
    const g = this.groups.get(groupId);
    g.workers.set(workerId, handler);
    g.heartbeats.set(workerId, Date.now());
  }

  heartbeat(groupId, workerId) { this.groups.get(groupId)?.heartbeats.set(workerId, Date.now()); }

  rebalance(groupId, partitions) {
    const g = this.groups.get(groupId); if (!g) return;
    const workers = [...g.workers.keys()];
    g.assignments.clear();
    if (!workers.length) return;
    for (let p = 0; p < partitions; p += 1) g.assignments.set(p, workers[p % workers.length]);
  }

  handlerFor(groupId, partition) {
    const g = this.groups.get(groupId); if (!g) return null;
    const workerId = g.assignments.get(partition);
    return workerId ? g.workers.get(workerId) : null;
  }
}
