export function validateGovernanceProposal(proposal, context = {}) {
  if (proposal?.type === "DIRECT_LEDGER_WRITE") return { ok: false, reason: "NO_DIRECT_LEDGER_MODIFICATION" };
  if (proposal?.type === "BYPASS_CONSENSUS") return { ok: false, reason: "NO_CONSENSUS_BYPASS" };
  if (proposal?.type === "SET_QUORUM" && Number(proposal.value) < Number(context.minSafeQuorum || 0.67)) {
    return { ok: false, reason: "QUORUM_BELOW_SAFETY_THRESHOLD" };
  }
  return { ok: true, reason: "VALID" };
}
