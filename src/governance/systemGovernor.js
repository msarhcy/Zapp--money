import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemState } from "./systemState.js";

const MAX_DAILY_VOLUME = Number(process.env.GOV_MAX_DAILY_VOLUME || 2_000_000);
const MAX_RISK_SCORE = Number(process.env.GOV_MAX_RISK_SCORE || 0.75);
const MAX_LIQUIDITY_DRAIN = Number(process.env.GOV_MAX_LIQ_DRAIN || 300_000);

const totals = new Map();
const liquidityDrain = new Map();

function dayKey() { return new Date().toISOString().slice(0, 10); }

function reject(reason, ctx = {}) {
  eventBus.emit(EVENT_TYPES.GOVERNANCE_VIOLATION, { reason, ...ctx, mode: systemState.getMode() });
  return { ok: false, reason };
}

export const systemGovernor = {
  canExecute({ amount = 0, risk = 0, type = "generic" } = {}) {
    const mode = systemState.getMode();
    if (mode === systemState.MODES.FREEZE_ALL || mode === systemState.MODES.READ_ONLY) {
      return reject("MODE_BLOCK", { type, amount });
    }

    if (Number(risk) > MAX_RISK_SCORE) return reject("RISK_LIMIT", { type, risk });

    const key = dayKey();
    const volume = totals.get(key) || 0;
    if (volume + Number(amount) > MAX_DAILY_VOLUME) return reject("DAILY_VOLUME_LIMIT", { type, amount });

    if (String(type).includes("liquidity")) {
      const drain = liquidityDrain.get(key) || 0;
      if (drain + Number(amount) > MAX_LIQUIDITY_DRAIN) return reject("LIQUIDITY_DRAIN_LIMIT", { amount });
    }

    return { ok: true, reason: "OK" };
  },

  validateMeshRoute(route = {}) {
    const hops = Array.isArray(route.path) ? Math.max(0, route.path.length - 1) : 0;
    if (hops === 0) return reject("MESH_ROUTE_EMPTY", { route });
    if (hops > 5) return reject("MESH_ROUTE_TOO_LONG", { hops });
    if (Number(route.confidence || 0) < 0.55) return reject("MESH_ROUTE_LOW_CONFIDENCE", { confidence: route.confidence });
    return { ok: true, reason: "OK" };
  },

  approveAction(action = {}) {
    if (Number(action.confidence || 1) < 0.55) return reject("LOW_CONFIDENCE", action);
    if (["FREEZE_ALL", "READ_ONLY"].includes(systemState.getMode())) return reject("MODE_BLOCK", action);
    return this.canExecute({ amount: action.amount || 0, risk: action.risk || 0, type: action.type || "action" });
  },

  registerExecution({ amount = 0, type = "generic" } = {}) {
    const key = dayKey();
    totals.set(key, (totals.get(key) || 0) + Number(amount));
    if (String(type).includes("liquidity")) liquidityDrain.set(key, (liquidityDrain.get(key) || 0) + Number(amount));
  },
};
