import { fullSystemReplay } from "../replay/fullSystemReplay.js";
import { validateEventConsistency } from "../validator/eventConsistencyValidator.js";
import { partitionCoordinator } from "../eventBackbone/partitionCoordinator.js";

export async function selfHeal({ events = [], failedRegion = null } = {}) {
  const validation = validateEventConsistency(events);
  const actions = [];
  if (!validation.ok) {
    await fullSystemReplay();
    actions.push("REPLAY_TRIGGERED");
  }
  if (failedRegion) {
    partitionCoordinator.failoverRegion(failedRegion);
    actions.push("REGION_FAILOVER_TRIGGERED");
  }
  return { healed: true, actions, validation };
}
