export class ConsensusNetwork {
  constructor({ latencyMs = [5, 50], packetLossRate = 0.02 } = {}) {
    this.nodes = new Map();
    this.latencyMs = latencyMs;
    this.packetLossRate = packetLossRate;
  }
  register(node) { this.nodes.set(node.region, node); }
  randDelay() { const [a,b] = this.latencyMs; return a + Math.floor(Math.random() * (b-a+1)); }
  async broadcastProposal(proposal) {
    const tasks = [...this.nodes.values()].map(async (n) => {
      if (Math.random() < this.packetLossRate) return null;
      await new Promise((r) => setTimeout(r, this.randDelay()));
      return n.onProposal(proposal);
    });
    return Promise.all(tasks);
  }
}
