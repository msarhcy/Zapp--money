import { Router } from "express";
import { authorize } from "../middleware/auth.js";
import { updateGlobalState } from "../../controlPlane/globalStateStore.js";

export function controlRoutes({ controlPlane }) {
  const r = Router();
  r.post("/mode", authorize("*"), async (req, res) => { const st = await updateGlobalState({ systemMode: req.body.mode }); res.json({ ok: true, state: st }); });
  r.post("/kill-switch", authorize("*"), async (_req, res) => { await controlPlane.emergencyOverride("api_kill_switch"); res.json({ ok: true }); });
  r.post("/recover", authorize("CONTROL_RECOVER"), async (_req, res) => { await updateGlobalState({ systemMode: "DEGRADED" }); res.json({ ok: true }); });
  return r;
}
