import express from "express";
import { replayTransaction } from "../controllers/replay.controller.js";
import { db } from "../../db/index.js";
import { settleTransaction } from "../../core/moneyEngine.js";

const router = express.Router();

router.post("/transaction/:id", replayTransaction);

router.post("/dlq", async (req, res, next) => {
  try {
    const limit = Number(req.body?.limit || 20);
    const { rows } = await db.query("SELECT transaction_id FROM settlement_dlq ORDER BY failed_at ASC LIMIT $1", [limit]);
    const results = [];
    for (const row of rows) {
      try { results.push({ transactionId: row.transaction_id, result: await settleTransaction(row.transaction_id) }); }
      catch (e) { results.push({ transactionId: row.transaction_id, error: e.message }); }
    }
    res.json({ success: true, processed: results.length, results });
  } catch (e) { next(e); }
});

export default router;
