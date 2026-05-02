import { LEDGER_EVENTS } from "../ledger/eventSourcedLedger.js";

export function rebuildStateFromEvents(events = []) {
  const balances = new Map();
  const transactions = new Map();
  const settlement = new Map();
  const fraud = new Map();

  for (const e of events) {
    const p = e.payload || {};
    if (e.type === LEDGER_EVENTS.TRANSFER_INITIATED || e.type === LEDGER_EVENTS.TRANSFER_COMPLETED) {
      balances.set(p.from, (balances.get(p.from) || 0) - Number(p.amount || 0));
      balances.set(p.to, (balances.get(p.to) || 0) + Number(p.amount || 0));
      transactions.set(p.transactionId, { status: e.type, ...p });
    }
    if (e.type === LEDGER_EVENTS.SETTLEMENT_CONFIRMED) settlement.set(p.transactionId, { status: "SETTLED", settlementId: p.settlementId });
    if (e.type === LEDGER_EVENTS.FRAUD_BLOCKED) fraud.set(p.transactionId, { blocked: true, reason: p.reason });
    if (e.type === LEDGER_EVENTS.REVERSAL_EXECUTED) transactions.set(p.transactionId, { status: "REVERSED", ...p });
  }

  return { balances: Object.fromEntries(balances), transactions: Object.fromEntries(transactions), settlement: Object.fromEntries(settlement), fraud: Object.fromEntries(fraud) };
}
