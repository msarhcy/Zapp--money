import crypto from "crypto";

export function createProposal({ transactionId, ledgerDelta, region, traceId, replayId = null }) {
  const timestamp = Date.now();
  const payload = `${transactionId}|${JSON.stringify(ledgerDelta)}|${timestamp}|${region}|${replayId || ""}`;
  const operationHash = crypto.createHash("sha256").update(payload).digest("hex");
  return { transactionId, operationHash, ledgerDelta, timestamp, region, traceId, replayId };
}

export function verifyProposalHash(proposal) {
  const payload = `${proposal.transactionId}|${JSON.stringify(proposal.ledgerDelta)}|${proposal.timestamp}|${proposal.region}|${proposal.replayId || ""}`;
  return crypto.createHash("sha256").update(payload).digest("hex") === proposal.operationHash;
}
