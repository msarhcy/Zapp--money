export class GlobalFinancialRouter {
  constructor({ maxPaths = 3 } = {}) { this.maxPaths = maxPaths; }

  route({ packet, routes = [] }) {
    const scored = routes.map((r) => {
      const latencyScore = 1 / Math.max(1, Number(r.latencyMs || 1));
      const liquidityScore = Number(r.liquidity || 0);
      const riskPenalty = 1 - Number(r.risk || 0);
      const compliance = r.regulatoryAllowed ? 1 : 0;
      const score = compliance * ((0.35 * latencyScore) + (0.4 * liquidityScore) + (0.25 * riskPenalty));
      return { ...r, score };
    }).filter((r) => r.regulatoryAllowed).sort((a, b) => b.score - a.score);

    return { primary: scored[0] || null, multipath: scored.slice(0, this.maxPaths) };
  }
}

export const globalFinancialRouter = new GlobalFinancialRouter();
