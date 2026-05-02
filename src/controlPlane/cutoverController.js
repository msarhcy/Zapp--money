import { globalStateStore } from "./globalStateStore.js";

export const CUTOVER_MODES = Object.freeze({
  SHADOW_MODE: "SHADOW_MODE",
  DUAL_WRITE_MODE: "DUAL_WRITE_MODE",
  PRIMARY_NODE_MODE: "PRIMARY_NODE_MODE",
  EMERGENCY_ROLLBACK_MODE: "EMERGENCY_ROLLBACK_MODE",
});

export function setCutoverMode(mode) {
  if (!Object.values(CUTOVER_MODES).includes(mode)) throw new Error("INVALID_CUTOVER_MODE");
  globalStateStore.setMode(mode);
  return mode;
}

export function getCutoverMode() { return globalStateStore.get().cutoverMode; }
