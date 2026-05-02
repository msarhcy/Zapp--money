import { validateGovernanceProposal } from "./policyDecisionEngine.js";

export class GovernanceExecutionQueue {
  constructor({ consensusSubmit = async () => ({ accepted: true }) } = {}) {
    this.consensusSubmit = consensusSubmit;
    this.queue = [];
  }

  enqueue(proposal) { this.queue.push({ proposal, state: "proposal" }); }

  async processNext(context = {}) {
    const item = this.queue.shift();
    if (!item) return null;
    item.state = "validation";
    const valid = validateGovernanceProposal(item.proposal, context);
    if (!valid.ok) return { ...item, state: "rejected", reason: valid.reason };
    item.state = "consensus";
    const result = await this.consensusSubmit(item.proposal);
    if (!result.accepted) return { ...item, state: "rejected", reason: "CONSENSUS_REJECTED" };
    item.state = "execution";
    return { ...item, executed: true };
  }
}
