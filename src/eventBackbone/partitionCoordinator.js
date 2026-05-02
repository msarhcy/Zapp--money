import crypto from "crypto";

export class PartitionCoordinator {
  constructor({ partitionCount = Number(process.env.EVENT_PARTITIONS || 32), regions = (process.env.EVENT_REGIONS || "us-east,eu-west,ap-south").split(",") } = {}) {
    this.partitionCount = Math.max(1, partitionCount);
    this.regions = regions;
    this.partitionToRegion = new Map();
    this.rebalanceEvents = 0;
    this.assignInitial();
  }

  hashToPartition(key) {
    const h = crypto.createHash("sha256").update(String(key)).digest();
    return h.readUInt32BE(0) % this.partitionCount;
  }

  assignInitial() {
    this.partitionToRegion.clear();
    for (let p = 0; p < this.partitionCount; p += 1) this.partitionToRegion.set(p, this.regions[p % this.regions.length]);
  }

  regionForPartition(partitionId) { return this.partitionToRegion.get(partitionId); }

  reassignPartition(partitionId, region) {
    this.partitionToRegion.set(partitionId, region);
    this.rebalanceEvents += 1;
  }

  failoverRegion(region) {
    const target = this.regions.find((r) => r !== region) || region;
    for (const [p, r] of this.partitionToRegion.entries()) if (r === region) this.reassignPartition(p, target);
  }
}

export const partitionCoordinator = new PartitionCoordinator();
