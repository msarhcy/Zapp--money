export class LiquidityMeshCoordinator {
  constructor() { this.liquidity = new Map(); }

  updateRegion(region, amount) { this.liquidity.set(region, Number(amount)); }

  optimizeMovement({ from, to, amount }) {
    const fromL = this.liquidity.get(from) || 0;
    const toL = this.liquidity.get(to) || 0;
    if (fromL < amount) return { ok: false, reason: "INSUFFICIENT_SOURCE_LIQUIDITY" };
    if (toL + amount < 0) return { ok: false, reason: "TARGET_DEADLOCK_RISK" };
    this.liquidity.set(from, fromL - amount);
    this.liquidity.set(to, toL + amount);
    return { ok: true, moved: amount };
  }
}

export const liquidityMeshCoordinator = new LiquidityMeshCoordinator();
