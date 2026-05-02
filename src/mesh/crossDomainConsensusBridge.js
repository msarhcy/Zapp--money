import crypto from "crypto";

const seenProofs = new Set();

export function verifyFinalityProof(proof) {
  if (!proof?.certificateHash) return { ok: false, reason: "MISSING_CERT" };
  if (seenProofs.has(proof.certificateHash)) return { ok: false, reason: "DUPLICATE_PROOF" };
  seenProofs.add(proof.certificateHash);
  const material = `${proof.proposalId}|${proof.postStateHash}|${proof.signatures?.length || 0}`;
  const check = crypto.createHash("sha256").update(material).digest("hex");
  return { ok: true, proofHash: check };
}

export function assertNoConflict(localStateHash, remoteStateHash) {
  return { ok: localStateHash === remoteStateHash, reason: localStateHash === remoteStateHash ? "CONSISTENT" : "STATE_CONFLICT" };
}
