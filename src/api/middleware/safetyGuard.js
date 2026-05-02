import { evaluatePolicy } from "../../controlPlane/policyEngine.js";
import { blockIfViolation } from "../../controlPlane/invariantGuard.js";
import { getGlobalState } from "../../controlPlane/globalStateStore.js";

export function safetyGuard(action) {
  return async (req, res, next) => {
    try {
      const state = await getGlobalState();
      if (state.systemMode === "SHUTDOWN" && req.method !== "GET") return res.status(423).json({ error: "SYSTEM_LOCKED" });
      await blockIfViolation();
      const pol = evaluatePolicy(action, { ledgerImbalance: false, splitBrain: false, systemMode: state.systemMode });
      if (!pol.allowed) return res.status(409).json({ error: "BLOCKED_BY_POLICY", reason: pol.reason });
      next();
    } catch (error) {
      return res.status(409).json({ error: error.message || "SAFETY_GUARD_BLOCK" });
    }
  };
}
