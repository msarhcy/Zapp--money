import { finalityStateTracker } from "../consensusBridge/finalityStateTracker.js";
import { SettlementWorkerPool } from "./SettlementWorkerPool.js";
import { consumerGroups } from "../eventBackbone/consumerGroups.js";
import { enqueueSettlement } from "./settlementProcessor.js";
import { EventProjectionWorker } from "../workers/eventProjectionWorker.js";

export const settlementWorkerPool = new SettlementWorkerPool();
export const projectionWorker = new EventProjectionWorker();

consumerGroups.register("settlement-engine", async (event) => {
  const p = event.payload || {};
  if (p.type !== "TRANSFER_COMPLETED") return;
  if (!finalityStateTracker.isFinal(event.eventId)) return;
  await enqueueSettlement({
    transactionId: event.transactionId,
    fromAccount: p.from,
    toAccount: p.to,
    amount: Number(p.amount),
    currency: p.currency || "ZAR",
    traceId: event.eventId,
  });
});

consumerGroups.register("ledger-sync", async () => {
  await projectionWorker.runOnce();
});
