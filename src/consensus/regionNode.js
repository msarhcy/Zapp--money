import crypto from "crypto";
import { verifyProposalHash } from "./proposalManager.js";

export class RegionNode {
  constructor({ region, financialLayer, downRate = 0, byzantineRate = 0 }) {
    this.region = region;
    this.financialLayer = financialLayer;
    this.downRate = downRate;
    this.byzantineRate = byzantineRate;
  }
  async onProposal(proposal) {
    if (Math.random() < this.downRate) return null;
    const validHash = verifyProposalHash(proposal);
    let vote = "COMMIT"; let reason = "OK";
    if (!validHash) { vote = "REJECT"; reason = "HASH_MISMATCH"; }
    if (proposal.ledgerDelta?.doubleSpendAttempt) { vote = "REJECT"; reason = "DOUBLE_SPEND"; }
    if (proposal.ledgerDelta?.replayAttack) { vote = "REJECT"; reason = "REPLAY_ATTACK"; }
    if (Math.random() < this.byzantineRate) vote = vote === "COMMIT" ? "REJECT" : "COMMIT";
    const signature = crypto.createHash("sha256").update(`${this.region}:${proposal.transactionId}:${vote}`).digest("hex");
    return { transactionId: proposal.transactionId, region: this.region, vote, reason, signature, operationHash: proposal.operationHash };
  }
}
