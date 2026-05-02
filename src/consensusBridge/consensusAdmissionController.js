import { controlPlane } from "../controlPlane.js";
import { finalityStateTracker, FINALITY_STATES } from "./finalityStateTracker.js";

const seen = new Set();

export function admitEvent(event, { getBalance = () => 0 } = {}) {
  if (["PAUSED", "SHUTDOWN"].includes(String(controlPlane.globalStateStore?.mode || "").toUpperCase())) {
    finalityStateTracker.set(event.eventId, FINALITY_STATES.REJECTED, { reason: "SYSTEM_PAUSED" });
    throw new Error("SYSTEM_PAUSED");
  }
  if (seen.has(event.eventId)) throw new Error("DUPLICATE_EVENT");
  seen.add(event.eventId);

  const amount = Number(event.payload?.amount || 0);
  if (amount < 0) throw new Error("NEGATIVE_AMOUNT");
  if (event.payload?.from && amount > 0 && getBalance(event.payload.from) < amount) throw new Error("DOUBLE_SPEND");

  finalityStateTracker.set(event.eventId, FINALITY_STATES.ADMITTED);
  return true;
}
