import crypto from "crypto";

const seenTx = new Map();

export function detectFraud(proposal, regionStateHashes = {}) {
  const issues = [];
  const prev = seenTx.get(proposal.transactionId);
  if (prev && prev.postStateHash !== proposal.postStateHash) issues.push("DOUBLE_SPEND_OR_NONDETERMINISM");
  seenTx.set(proposal.transactionId, proposal);

  const uniqueHashes = new Set(Object.values(regionStateHashes));
  if (uniqueHashes.size > 1) issues.push("CROSS_REGION_STATE_DIVERGENCE");

  if (!issues.length) return { fraud: false, proof: null };
  const proof = crypto.createHash("sha256").update(`${proposal.proposalId}|${issues.join("|")}`).digest("hex");
  return { fraud: true, issues, proof };
}
