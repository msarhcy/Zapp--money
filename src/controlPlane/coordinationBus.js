import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";

export class CoordinationBus {
  constructor() { this.regionState = new Map(); }
  syncState(region, state) {
    const start = Date.now();
    this.regionState.set(region, { ...state, seenAt: Date.now() });
    metrics.observe("coordination_sync_lag_ms", Date.now() - start);
    eventBus.emit("CONTROL_PLANE_ACTION", { type: "STATE_SYNC", region, state, timestamp: new Date().toISOString() });
  }
  resolveSplitBrain() {
    const states = [...this.regionState.values()];
    if (!states.length) return null;
    states.sort((a, b) => Number(b.version || 0) - Number(a.version || 0));
    return states[0];
  }
}
