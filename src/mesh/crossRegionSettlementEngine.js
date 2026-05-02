import { verifyFinalityProof } from "./crossDomainConsensusBridge.js";
import { liquidityMeshCoordinator } from "./liquidityMeshCoordinator.js";

export async function executeCrossRegionSettlement({ packet, path = [], fxQuote = (a) => a }) {
  const verified = verifyFinalityProof(packet.finalityProof);
  if (!verified.ok) throw new Error(`INVALID_FINALITY_PROOF:${verified.reason}`);

  let remaining = Number(packet.amount);
  for (const hop of path) {
    const converted = fxQuote(remaining, hop.fromCurrency || packet.currency, hop.toCurrency || packet.currency);
    const liq = liquidityMeshCoordinator.optimizeMovement({ from: hop.fromRegion, to: hop.toRegion, amount: converted });
    if (!liq.ok) throw new Error(`LIQUIDITY_BLOCK:${liq.reason}`);
    remaining = converted;
  }

  return { settled: true, finalAmount: remaining, hops: path.length };
}
