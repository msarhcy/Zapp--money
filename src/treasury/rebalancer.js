import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { getTreasuryState, updateTreasury } from "./treasuryState.js";

let inFlight = false;

export async function rebalanceLiquidity({ providerThreshold = 300_000, regionThreshold = 400_000 } = {}) {
  if (inFlight) return { skipped: true, reason: "REBALANCE_IN_FLIGHT" };
  inFlight = true;
  try {
    const s = getTreasuryState();
    eventBus.emit("TREASURY_REBALANCE_TRIGGERED", { snapshot: s });

    const providerMoves = [];
    if (s.perProvider.mobile < providerThreshold) providerMoves.push({ from: "bank", to: "mobile", amount: providerThreshold - s.perProvider.mobile });
    if (s.perProvider.card < providerThreshold) providerMoves.push({ from: "crypto", to: "card", amount: providerThreshold - s.perProvider.card });

    const regionMoves = [];
    if (s.perRegion.ZA < regionThreshold) regionMoves.push({ from: "US", to: "ZA", amount: regionThreshold - s.perRegion.ZA });

    updateTreasury((cur) => {
      for (const m of providerMoves) {
        const move = Math.max(0, Math.min(cur.perProvider[m.from], m.amount));
        cur.perProvider[m.from] -= move; cur.perProvider[m.to] += move;
      }
      for (const m of regionMoves) {
        const move = Math.max(0, Math.min(cur.perRegion[m.from], m.amount));
        cur.perRegion[m.from] -= move; cur.perRegion[m.to] += move;
      }
      return cur;
    });

    metrics.inc("rebalances_total");
    eventBus.emit("TREASURY_REBALANCE_COMPLETED", { providerMoves, regionMoves });
    return { ok: true, providerMoves, regionMoves };
  } finally { inFlight = false; }
}
