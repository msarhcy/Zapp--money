export function computeRiskAdaptivePolicy({ fraudRate = 0, latencyMs = 0 } = {}) {
  let transactionLimit = 10000;
  let riskThreshold = 0.75;
  if (fraudRate > 0.03) { transactionLimit *= 0.6; riskThreshold = 0.55; }
  if (latencyMs > 2000) { transactionLimit *= 0.8; }
  return { transactionLimit: Math.round(transactionLimit), riskThreshold };
}
