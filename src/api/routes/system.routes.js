import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { getGlobalState } from "../../controlPlane/globalStateStore.js";
import { metrics } from "../../observability/metrics.js";

export function systemRoutes() {
  const r = Router();
  r.get("/state", authorize("READ"), async (_req, res) => {
    const state = await getGlobalState();
    const snap = metrics.snapshot();
    res.json({ mode: state.systemMode, health: state.systemMode === "NORMAL" ? "HEALTHY" : "DEGRADED", dlqSize: snap.gauges['dlq_size:{}'] || 0, queueDepth: snap.gauges['queue_depth_current:{}'] || 0, consensusActive: true });
  });
  return r;
}
