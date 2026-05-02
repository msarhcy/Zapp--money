export class QuorumTracker {
  constructor(regions = []) { this.regions = regions; this.votes = new Map(); }
  addVote(transactionId, vote) {
    if (!this.votes.has(transactionId)) this.votes.set(transactionId, new Map());
    this.votes.get(transactionId).set(vote.region, vote);
  }
  getVotes(transactionId) { return [...(this.votes.get(transactionId)?.values() || [])]; }
  hasQuorum(transactionId) {
    const votes = this.getVotes(transactionId).filter((v) => v.vote === "COMMIT");
    return votes.length >= Math.floor(this.regions.length / 2) + 1;
  }
  getDecision(transactionId) {
    const all = this.getVotes(transactionId);
    const commits = all.filter((v) => v.vote === "COMMIT").length;
    const rejects = all.filter((v) => v.vote === "REJECT").length;
    if (commits >= Math.floor(this.regions.length / 2) + 1) return "COMMIT";
    if (rejects >= Math.floor(this.regions.length / 2) + 1) return "REJECT";
    return "PENDING";
  }
}
