import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { safetyGuard } from "../middleware/safetyGuard.js";
import { assertUserCanDebit } from "../../accounts/accountPermissions.js";
import { assertWithinLimits } from "../../accounts/accountLimits.js";

export function transactionsRoutes({ consensusEngine }) {
  const r = Router();
  r.post("/", authorize("TRANSACTION_CREATE"), safetyGuard("SETTLEMENT_EXECUTE"), async (req, res) => {
    const tx = req.body;
    await assertUserCanDebit(req.actor.id, tx.fromAccountId);
    await assertWithinLimits(tx.fromAccountId, tx.amount);
    const result = await consensusEngine.startConsensus({ transactionId: tx.transactionId, ledgerDelta: tx.ledgerDelta || { amount: tx.amount, fromAccountId: tx.fromAccountId, toAccountId: tx.toAccountId }, region: tx.region });
    res.json({ ok: true, result });
  });
  return r;
}
