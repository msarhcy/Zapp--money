export function generateGovernanceProposals({ fraudRate = 0, latencyMs = 0, validatorPerformance = [] } = {}) {
  const proposals = [];
  if (fraudRate > 0.02) proposals.push({ type: "INCREASE_RISK_THRESHOLD", reason: "high_fraud_rate", value: Math.min(1, fraudRate * 2) });
  if (latencyMs > 1500) proposals.push({ type: "THROTTLE_NON_CRITICAL_TRAFFIC", reason: "high_latency", value: 0.8 });
  const weak = validatorPerformance.filter((v) => v.score < 0.6).map((v) => v.id);
  if (weak.length) proposals.push({ type: "REBALANCE_VALIDATOR_WEIGHTS", reason: "weak_validators", validators: weak });
  return proposals.map((p) => ({ ...p, createdAt: new Date().toISOString(), status: "PROPOSED" }));
}
