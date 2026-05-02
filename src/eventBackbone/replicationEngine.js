export class ReplicationEngine {
  constructor({ regions = ["us-east", "eu-west", "ap-south"] } = {}) {
    this.regions = regions;
    this.regionEvents = new Map(regions.map((r) => [r, []]));
    this.delivered = new Set();
    this.replicationLagMs = 0;
  }

  async replicate(event) {
    const started = Date.now();
    await Promise.all(this.regions.map(async (region) => {
      if (this.delivered.has(`${region}:${event.eventId}`)) return;
      this.regionEvents.get(region).push(event);
      this.delivered.add(`${region}:${event.eventId}`);
    }));
    this.replicationLagMs = Date.now() - started;
    return true;
  }
}

export const replicationEngine = new ReplicationEngine();
