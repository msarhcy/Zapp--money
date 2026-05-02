import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { runWithTrace, createTraceContext } from "../observability/tracing.js";
import { createProposal } from "./proposalManager.js";
import { QuorumTracker } from "./quorumTracker.js";
import { ByzantineDetector } from "./byzantineDetector.js";
import { evaluatePolicy } from "../controlPlane/policyEngine.js";

export class ConsensusEngine {
  constructor({ regions = ["us-east","eu-west","af-south"], network, replayEngine, financialLayer }) {
    this.regions = regions;
    this.network = network;
    this.replayEngine = replayEngine;
    this.financialLayer = financialLayer;
    this.quorumTracker = new QuorumTracker(regions);
    this.byz = new ByzantineDetector();
    this.pending = new Map();
  }

  async startConsensus(transaction) {
    const trace = createTraceContext({ transactionId: transaction.transactionId });
    return runWithTrace(trace, async () => {
      const pol = evaluatePolicy("CONSENSUS_START", { splitBrain: false, systemMode: "NORMAL" });
      if (!pol.allowed) return { decision: "REJECT", reason: pol.reason, votes: [] };
      const start = Date.now();
      metrics.inc("consensus_started_total");
      metrics.set("consensus_quorum_size", Math.floor(this.regions.length / 2) + 1);
      eventBus.emit("CONSENSUS_STARTED", { transactionId: transaction.transactionId, traceId: trace.traceId, timestamp: new Date().toISOString() });

      const proposal = createProposal({ ...transaction, region: transaction.region || this.regions[0], traceId: trace.traceId });
      this.pending.set(transaction.transactionId, proposal);
      eventBus.emit("CONSENSUS_PROPOSAL_CREATED", proposal);

      const votes = (await this.network.broadcastProposal(proposal)).filter(Boolean);
      for (const v of votes) this.handleVote(v);

      const decision = this.quorumTracker.getDecision(transaction.transactionId);
      if (decision === "COMMIT") {
        await this.finalize(transaction.transactionId, transaction);
        metrics.inc("consensus_committed_total");
        metrics.observe("consensus_latency_ms", Date.now() - start);
        return { decision: "COMMIT", votes };
      }
      metrics.inc("consensus_failed_total");
      eventBus.emit("CONSENSUS_FAILED", { transactionId: transaction.transactionId, votes: votes.length, traceId: trace.traceId });
      await this.replayEngine?.replayBatch?.({ limit: 1, mode: "SAFE_REPLAY" });
      return { decision: "REJECT", votes };
    });
  }

  handleVote(vote) {
    this.byz.checkVote(vote);
    if (this.byz.isByzantine(vote.region)) return;
    this.quorumTracker.addVote(vote.transactionId, vote);
    eventBus.emit("CONSENSUS_VOTE_CAST", vote);
    if (this.quorumTracker.hasQuorum(vote.transactionId)) eventBus.emit("CONSENSUS_QUORUM_REACHED", { transactionId: vote.transactionId });
  }

  async finalize(transactionId, tx) {
    await this.financialLayer.executeFinancialOperation(async () => ({ committed: true }), {
      operationKey: `consensus:${transactionId}`,
      transactionId,
      action: "consensus_finalize",
    });
    eventBus.emit("CONSENSUS_COMMITTED", { transactionId, operationHash: this.pending.get(transactionId)?.operationHash || null });
    this.pending.delete(transactionId);
  }
}
