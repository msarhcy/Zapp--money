import { getBalance as getLedgerBalance } from "../core/ledgerEngine.js";

export async function getBalance(userId, currency = "ZAR", client = null) {
  return getLedgerBalance(userId, currency, client || undefined);
}

export async function hasSufficientFunds(userId, amount, currency = "ZAR", client = null) {
  const balanceCents = await getBalance(userId, currency, client);
  return balanceCents >= Math.round(Number(amount) * 100);
}
