const providers = [
  { provider: "BANK_A", type: "BANK_TRANSFER", region: "global", baseLatency: 220, failureRate: 0.03, cost: 0.012 },
  { provider: "CARD_X", type: "CARD", region: "global", baseLatency: 140, failureRate: 0.05, cost: 0.018 },
  { provider: "MOMO_Z", type: "MOBILE_MONEY", region: "africa", baseLatency: 180, failureRate: 0.04, cost: 0.01 },
  { provider: "CRYPTO_Q", type: "CRYPTO", region: "global", baseLatency: 260, failureRate: 0.02, cost: 0.008 },
];

export function pickProvider({ type, region = "global", amount = 0 }) {
  const pool = providers.filter((p) => p.type === type && (p.region === region || p.region === "global"));
  const scored = pool.map((p) => {
    const score = (1 - p.failureRate) * 0.45 + (1 / Math.max(1, p.baseLatency / 100)) * 0.25 + (1 - p.cost) * 0.2 + (amount < 10000 ? 0.1 : 0.04);
    return { ...p, score };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0] || providers[0];
  return { provider: best.provider, confidence: Number(best.score.toFixed(2)) };
}
