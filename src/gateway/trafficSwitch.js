import { globalStateStore } from "../controlPlane/globalStateStore.js";

export function setTrafficPercent(percent) { globalStateStore.setTrafficPercent(percent); }
export function shouldRouteToNode(requestId = "") {
  const p = globalStateStore.get().trafficPercent;
  const n = Math.abs([...String(requestId)].reduce((a, c) => a + c.charCodeAt(0), 0)) % 100;
  return n < p;
}
