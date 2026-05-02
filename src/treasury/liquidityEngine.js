import { getTreasuryState } from "./treasuryState.js";

const providerKey = { BANK_TRANSFER: "bank", CARD: "card", MOBILE_MONEY: "mobile", CRYPTO: "crypto" };

export function canExecutePayment({ amount, provider, region }) {
  const s = getTreasuryState();
  const p = providerKey[provider] || "bank";
  if (s.availableBalance < amount) return { ok: false, reason: "INSUFFICIENT_GLOBAL_LIQUIDITY" };
  if ((s.perProvider[p] || 0) < amount) return { ok: false, reason: "INSUFFICIENT_PROVIDER_LIQUIDITY" };
  if ((s.perRegion[region] || 0) < amount) return { ok: false, reason: "INSUFFICIENT_REGION_LIQUIDITY" };
  return { ok: true };
}

export function reserveLiquidity({ amount, provider, region }) {
  const check = canExecutePayment({ amount, provider, region });
  if (!check.ok) return check;
  return { ok: true };
}
