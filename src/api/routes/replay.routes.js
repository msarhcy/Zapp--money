import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { safetyGuard } from "../middleware/safetyGuard.js";

export function replayRoutes({ replayEngine }) {
  const r = Router();
  r.post("/transaction/:id", authorize("REPLAY"), safetyGuard("REPLAY_COMMIT"), async (req, res) => { res.json(await replayEngine.replayBatch({ traceId: req.params.id, limit: 1 })); });
  r.post("/dlq", authorize("REPLAY"), safetyGuard("REPLAY_COMMIT"), async (_req, res) => { res.json(await replayEngine.replayBatch({ limit: 50 })); });
  return r;
}
