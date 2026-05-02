import { controlPlane } from "../../controlPlane.js";

export function safetyGuard(req, res, next) {
  try {
    const action = req.method === "GET" ? "read" : "write";
    controlPlane.assert(action);
    next();
  } catch (error) {
    res.status(423).json({ success: false, error: "SAFETY_GUARD_BLOCK", reason: error.message });
  }
}
