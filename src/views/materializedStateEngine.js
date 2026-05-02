import { rebuildStateFromEvents } from "../state/rebuildEngine.js";

const materialized = { wallet_balances_view: {}, transaction_history_view: {}, fraud_risk_view: {} };

export function materialize(events = []) {
  const state = rebuildStateFromEvents(events);
  materialized.wallet_balances_view = state.balances;
  materialized.transaction_history_view = state.transactions;
  materialized.fraud_risk_view = state.fraud;
  return materialized;
}

export function getMaterializedViews() { return materialized; }
