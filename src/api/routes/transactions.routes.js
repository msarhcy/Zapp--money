import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { safetyGuard } from "../middleware/safetyGuard.js";

export function transactionsRoutes({ consensusEngine }) {
  const r = Router();
  r.post("/", authorize("TRANSACTION_CREATE"), safetyGuard("SETTLEMENT_EXECUTE"), async (req, res) => {
    const tx = req.body;
    const result = await consensusEngine.startConsensus({ transactionId: tx.transactionId, ledgerDelta: tx.ledgerDelta || { amount: tx.amount }, region: tx.region });
    res.json({ ok: true, result });
  });
  return r;
}
