import express from "express";
import { setGovernanceMode } from "../../governance/governanceMode.js";
import { killSwitch } from "../../governance/killSwitch.js";

const router = express.Router();

router.post("/mode", (req, res) => {
  const { mode } = req.body || {};
  if (!mode) return res.status(400).json({ success: false, error: "MODE_REQUIRED" });
  setGovernanceMode(mode);
  return res.json({ success: true, mode });
});

router.post("/kill-switch", (req, res) => {
  killSwitch.trigger(req.body?.reason || "manual");
  return res.json({ success: true, status: "TRIGGERED" });
});

export default router;
