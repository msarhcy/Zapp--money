import express from "express";
import { MoneyEngine } from "../core/moneyEngine.js";
import { getCutoverMode, CUTOVER_MODES } from "../controlPlane/cutoverController.js";
import { shouldRouteToNode } from "./trafficSwitch.js";
import { executeShadow } from "./shadowExecutor.js";
import { executeDualWrite } from "./dualWriteEngine.js";

async function nodeTxn(body, req) {
  return MoneyEngine.createTransaction({
    type: body.type || "transfer",
    from: body.fromAccountId,
    to: body.toAccountId,
    amount: Number(body.amount),
    currency: body.currency || "ZAR",
    risk: 0.1,
  }, req.headers["idempotency-key"] || null);
}

function fakeSupabaseWrite(body) { return Promise.resolve({ ok: true, legacy: true, body }); }

const router = express.Router();

router.post(["/transfer", "/withdraw", "/topup", "/settle"], async (req, res, next) => {
  try {
    const mode = getCutoverMode();
    const traceId = req.headers["x-request-id"] || null;
    const runNode = () => nodeTxn(req.body, req);
    const runSupabase = () => fakeSupabaseWrite(req.body);

    if (mode === CUTOVER_MODES.SHADOW_MODE) {
      const result = await executeShadow({ supabasePrimary: runSupabase, nodeShadow: runNode, traceId });
      return res.json({ success: true, mode, result });
    }

    if (mode === CUTOVER_MODES.DUAL_WRITE_MODE || (mode === CUTOVER_MODES.PRIMARY_NODE_MODE && !shouldRouteToNode(traceId))) {
      const result = await executeDualWrite({ nodeWrite: runNode, supabaseWrite: runSupabase });
      return res.json({ success: true, mode, result });
    }

    if (mode === CUTOVER_MODES.EMERGENCY_ROLLBACK_MODE) {
      const result = await runSupabase();
      return res.json({ success: true, mode, result });
    }

    const result = await runNode();
    return res.json({ success: true, mode, result });
  } catch (e) { return next(e); }
});

export default router;
