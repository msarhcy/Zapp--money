import { metrics } from "../observability/metrics.js";

const state = {
  totalBalance: 5_000_000,
  availableBalance: 4_000_000,
  reservedBalance: 1_000_000,
  perProvider: { bank: 2_000_000, card: 1_000_000, mobile: 800_000, crypto: 1_200_000 },
  perRegion: { ZA: 1_500_000, US: 2_000_000, EU: 1_500_000 },
  version: 1,
};

export function getTreasuryState() { return structuredClone(state); }

export function updateTreasury(mutator) {
  const next = mutator(structuredClone(state));
  if (next.availableBalance < 0 || next.totalBalance < 0) throw new Error("NEGATIVE_TREASURY_STATE");
  Object.assign(state, next, { version: state.version + 1 });
  metrics.set("treasury_total_balance", state.totalBalance);
  metrics.set("treasury_available_balance", state.availableBalance);
  return getTreasuryState();
}
