import crypto from "crypto";

export class PartitionCoordinator {
  constructor({ partitions = Number(process.env.EVENT_PARTITIONS || 32), region = process.env.REGION || "global" } = {}) {
    this.partitions = Math.max(1, partitions);
    this.region = region;
    this.partitionOwners = new Map();
  }

  partitionForKey(key) {
    const hash = crypto.createHash("sha256").update(String(key)).digest();
    return hash.readUInt32BE(0) % this.partitions;
  }

  assignOwners(workerIds = []) {
    if (!workerIds.length) return;
    this.partitionOwners.clear();
    for (let p = 0; p < this.partitions; p += 1) this.partitionOwners.set(p, workerIds[p % workerIds.length]);
  }

  scalePartitions(nextCount) { this.partitions = Math.max(1, Number(nextCount || this.partitions)); }

  ownerForPartition(partition) { return this.partitionOwners.get(partition) || null; }
}
