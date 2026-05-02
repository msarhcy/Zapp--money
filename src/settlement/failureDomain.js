export class FailureDomain {
  constructor() { this.isolatedPartitions = new Set(); }
  isolate(partitionId) { this.isolatedPartitions.add(partitionId); }
  recover(partitionId) { this.isolatedPartitions.delete(partitionId); }
  isIsolated(partitionId) { return this.isolatedPartitions.has(partitionId); }
}

export const failureDomain = new FailureDomain();
