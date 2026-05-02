import { eventBus } from "../events/eventBus.js";

export const LEDGER_EVENTS = Object.freeze({
  TRANSFER_INITIATED: "TRANSFER_INITIATED",
  TRANSFER_COMPLETED: "TRANSFER_COMPLETED",
  SETTLEMENT_CONFIRMED: "SETTLEMENT_CONFIRMED",
  FRAUD_BLOCKED: "FRAUD_BLOCKED",
  REVERSAL_EXECUTED: "REVERSAL_EXECUTED",
});

export async function recordTransfer({ from, to, amount, transactionId, currency = "ZAR" }) {
  await eventBus.emit(LEDGER_EVENTS.TRANSFER_INITIATED, { from, to, amount, transactionId, currency }, { transactionId });
  await eventBus.emit(LEDGER_EVENTS.TRANSFER_COMPLETED, { from, to, amount, transactionId, currency }, { transactionId });
}

export async function recordSettlementConfirmed({ transactionId, settlementId }) {
  await eventBus.emit(LEDGER_EVENTS.SETTLEMENT_CONFIRMED, { transactionId, settlementId }, { transactionId });
}

export async function recordFraudBlocked({ transactionId, reason }) {
  await eventBus.emit(LEDGER_EVENTS.FRAUD_BLOCKED, { transactionId, reason }, { transactionId });
}

export async function recordReversal({ transactionId, originalTransactionId, amount }) {
  await eventBus.emit(LEDGER_EVENTS.REVERSAL_EXECUTED, { transactionId, originalTransactionId, amount }, { transactionId });
}
