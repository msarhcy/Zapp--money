import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { db } from "../../db/index.js";
import { processSettlementJob } from "../../settlement/settlementProcessor.js";

export function settlementRoutes() {
  const r = Router();
  r.post("/process/:transactionId", authorize("SETTLEMENT_PROCESS"), async (req, res) => {
    const q = await db.query(`SELECT * FROM settlement_queue WHERE transaction_id = $1 LIMIT 1`, [req.params.transactionId]);
    if (!q.rows[0]) return res.status(404).json({ error: "NOT_FOUND" });
    const out = await processSettlementJob(q.rows[0], { workerId: "api-operator" });
    res.json(out);
  });
  r.get("/queue", authorize("READ"), async (_req, res) => {
    const q = await db.query(`SELECT * FROM settlement_queue ORDER BY created_at DESC LIMIT 100`);
    res.json({ items: q.rows });
  });
  return r;
}
