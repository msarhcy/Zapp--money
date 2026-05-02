import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemState } from "./systemState.js";

/* =========================================================
   MODES
========================================================= */
export const GOVERNANCE_MODE = {
  STRICT: "STRICT",
  SIMULATION: "SIMULATION",
  FREEZE_ALL: "FREEZE_ALL",
  READ_ONLY: "READ_ONLY",
};

let currentMode = GOVERNANCE_MODE.STRICT;

/* =========================================================
   SET MODE
========================================================= */
export function setGovernanceMode(mode) {
  currentMode = mode;
  systemState.setMode?.(mode);
}

/* =========================================================
   GET MODE
========================================================= */
export function getGovernanceMode() {
  return currentMode;
}

/* =========================================================
   LIMITS
========================================================= */
const MAX_DAILY_VOLUME = Number(process.env.GOV_MAX_DAILY_VOLUME || 2_000_000);
const MAX_RISK_SCORE = Number(process.env.GOV_MAX_RISK_SCORE || 0.75);
const MAX_LIQUIDITY_DRAIN = Number(process.env.GOV_MAX_LIQ_DRAIN || 300_000);

const totals = new Map();
const liquidityDrain = new Map();

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

function reject(reason, ctx = {}) {
  eventBus.emit(EVENT_TYPES.GOVERNANCE_VIOLATION, {
    reason,
    ...ctx,
    mode: currentMode,
  });

  return { ok: false, reason };
}

/* =========================================================
   CORE GOVERNOR
========================================================= */
export const systemGovernor = {
  canExecute({ amount = 0, risk = 0, type = "generic" } = {}) {
    if (currentMode === GOVERNANCE_MODE.FREEZE_ALL || systemState.getMode?.() === systemState.MODES.FREEZE_ALL) {
      return { ok: false, reason: "SYSTEM_FROZEN" };
    }
    if (currentMode === GOVERNANCE_MODE.READ_ONLY) {
      return reject("MODE_BLOCK", { type, amount });
    }

    if (Number(risk) > MAX_RISK_SCORE) {
      return reject("RISK_LIMIT", { type, risk });
    }

    const key = dayKey();
    const volume = totals.get(key) || 0;

    if (volume + Number(amount) > MAX_DAILY_VOLUME) {
      return reject("DAILY_VOLUME_LIMIT", { type, amount });
    }

    if (String(type).includes("liquidity")) {
      const drain = liquidityDrain.get(key) || 0;

      if (drain + Number(amount) > MAX_LIQUIDITY_DRAIN) {
        return reject("LIQUIDITY_DRAIN_LIMIT", { amount });
      }
    }

    return { ok: true, reason: "OK" };
  },

  validateMeshRoute(route = {}) {
    const hops = Array.isArray(route.path)
      ? Math.max(0, route.path.length - 1)
      : 0;

    if (hops === 0) return reject("MESH_ROUTE_EMPTY");
    if (hops > 5) return reject("MESH_ROUTE_TOO_LONG", { hops });
    if (Number(route.confidence || 0) < 0.55) {
      return reject("MESH_ROUTE_LOW_CONFIDENCE");
    }

    return { ok: true, reason: "OK" };
  },

  registerExecution({ amount = 0, type = "generic" } = {}) {
    const key = dayKey();

    totals.set(key, (totals.get(key) || 0) + Number(amount));

    if (String(type).includes("liquidity")) {
      liquidityDrain.set(
        key,
        (liquidityDrain.get(key) || 0) + Number(amount)
      );
    }
  },
};