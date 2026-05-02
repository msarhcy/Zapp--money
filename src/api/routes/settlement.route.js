import express from "express";
import { db } from "../../db/index.js";
import { settleTransaction } from "../../core/moneyEngine.js";

const router = express.Router();

router.get("/queue", async (req, res, next) => {
  try {
    const { rows } = await db.query("SELECT * FROM settlement_queue WHERE status IN ('PENDING','PROCESSING') ORDER BY created_at ASC LIMIT 200");
    res.json({ success: true, queue: rows });
  } catch (e) { next(e); }
});

router.post("/process/:transactionId", async (req, res, next) => {
  try {
    const result = await settleTransaction(req.params.transactionId);
    res.json({ success: true, result });
  } catch (e) { next(e); }
});

export default router;
