import crypto from "crypto";

export function createFinalityCertificate({ proposal, quorum, votes }) {
  if (quorum.state !== "ACCEPTED") throw new Error("CANNOT_FINALIZE_NON_ACCEPTED");
  const signatures = votes.filter((v) => v.valid).map((v) => ({ validatorId: v.validatorId, signature: v.signature }));
  const certificateHash = crypto.createHash("sha256").update(`${proposal.proposalId}|${proposal.preStateHash}|${proposal.postStateHash}|${signatures.map((s) => s.signature).join("|")}`).digest("hex");
  return Object.freeze({ proposalId: proposal.proposalId, eventId: proposal.eventId, transactionId: proposal.transactionId, preStateHash: proposal.preStateHash, postStateHash: proposal.postStateHash, signatures, certificateHash, finalizedAt: new Date().toISOString() });
}
