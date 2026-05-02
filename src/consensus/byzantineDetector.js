import { metrics } from "../observability/metrics.js";
import { eventBus } from "../events/eventBus.js";

export class ByzantineDetector {
  constructor() { this.flags = new Set(); this.seen = new Map(); }
  checkVote(vote) {
    const k = `${vote.transactionId}:${vote.region}`;
    const prev = this.seen.get(k);
    if (prev && prev.vote !== vote.vote) this.markByzantine(vote.region, "CONFLICTING_VOTE");
    if (!vote.signature || vote.signature.length < 10) this.markByzantine(vote.region, "INVALID_SIGNATURE");
    this.seen.set(k, vote);
  }
  markByzantine(regionId, reason = "UNKNOWN") {
    if (this.flags.has(regionId)) return;
    this.flags.add(regionId);
    metrics.inc("byzantine_nodes_detected");
    eventBus.emit("CONSENSUS_BYZANTINE_DETECTED", { region: regionId, reason, timestamp: new Date().toISOString() });
  }
  isByzantine(regionId) { return this.flags.has(regionId); }
}
