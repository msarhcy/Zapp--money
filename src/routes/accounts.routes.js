import express from "express";
import { db } from "../db/index.js";

const router = express.Router();

router.get("/:accountId/balance", async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT COALESCE(SUM(CASE WHEN entry_type='CREDIT' THEN amount WHEN entry_type='DEBIT' THEN -amount ELSE 0 END),0) AS balance_cents
       FROM wallet_ledger WHERE user_id = $1`,
      [req.params.accountId]
    );
    res.json({ success: true, accountId: req.params.accountId, balanceCents: Number(rows[0]?.balance_cents || 0) });
  } catch (e) { next(e); }
});

export default router;
