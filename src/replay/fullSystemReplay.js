import { eventLog } from "../eventStore/eventLog.js";
import { rebuildStateFromEvents } from "../state/rebuildEngine.js";

export async function fullSystemReplay({ partitions = 32 } = {}) {
  const events = [];
  for (let p = 0; p < partitions; p += 1) events.push(...await eventLog.readPartition(p).catch(() => []));
  events.sort((a, b) => a.globalOffset - b.globalOffset);
  return rebuildStateFromEvents(events);
}
