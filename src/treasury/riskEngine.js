import { getTreasuryState } from "./treasuryState.js";

export function assessLiquidityRisk({ recentVolume = 0, providerOutage = false, fraudWave = false } = {}) {
  const s = getTreasuryState();
  const utilization = 1 - (s.availableBalance / Math.max(1, s.totalBalance));
  const score = utilization * 0.5 + (recentVolume > 500000 ? 0.2 : 0) + (providerOutage ? 0.2 : 0) + (fraudWave ? 0.2 : 0);
  const riskLevel = score > 0.85 ? "CRITICAL" : score > 0.65 ? "HIGH" : score > 0.4 ? "MEDIUM" : "LOW";
  return { riskLevel, confidence: Math.min(0.99, 0.6 + score / 2), reason: providerOutage ? "PROVIDER_INSTABILITY" : fraudWave ? "FRAUD_WAVE" : "UTILIZATION" };
}

export function predictLiquidityNeeds({ velocity = 0, hour = new Date().getUTCHours(), fraudMultiplier = 1 } = {}) {
  const timeFactor = [0,1,2,3,4,5].includes(hour) ? 0.7 : [12,13,14,15,16].includes(hour) ? 1.3 : 1;
  return Math.round(velocity * timeFactor * fraudMultiplier * 1.15);
}
