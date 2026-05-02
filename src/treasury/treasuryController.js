import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { assessLiquidityRisk } from "./riskEngine.js";
import { rebalanceLiquidity } from "./rebalancer.js";

export async function runTreasuryControlCycle({ recentVolume = 0, providerOutage = false, fraudWave = false, controlPlaneEngine } = {}) {
  const risk = assessLiquidityRisk({ recentVolume, providerOutage, fraudWave });
  metrics.set("liquidity_risk_level", risk.riskLevel === "LOW" ? 1 : risk.riskLevel === "MEDIUM" ? 2 : risk.riskLevel === "HIGH" ? 3 : 4);

  if (["HIGH", "CRITICAL"].includes(risk.riskLevel)) {
    const rebalance = await rebalanceLiquidity({});
    if (risk.riskLevel === "CRITICAL") {
      await controlPlaneEngine?.applyAction?.({ type: "PAUSE_SETTLEMENT", reason: "LIQUIDITY_CRITICAL" });
      metrics.inc("liquidity_failures_total");
    }
    eventBus.emit("TREASURY_RISK_ACTION", { risk, rebalance });
    return { risk, rebalance };
  }
  return { risk, rebalance: null };
}
