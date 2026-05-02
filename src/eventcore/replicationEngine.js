export class EventcoreReplicationEngine {
  constructor({ regions = ["us-east", "eu-west", "ap-south"] } = {}) {
    this.regions = regions;
    this.replication_delay_ms = 0;
    this.conflicts = [];
  }

  async replicate(event) {
    const t0 = Date.now();
    await Promise.all(this.regions.map(async () => Promise.resolve()));
    this.replication_delay_ms = Date.now() - t0;
    return true;
  }
}
