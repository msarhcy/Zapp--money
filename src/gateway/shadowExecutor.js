import { eventBus } from "../events/eventBus.js";
import { consistencyChecker } from "./consistencyChecker.js";
import { recordMigrationSample } from "../controlPlane/migrationMonitor.js";

export async function executeShadow({ supabasePrimary, nodeShadow, traceId }) {
  const t0 = Date.now();
  const primary = await supabasePrimary();
  const shadow = await nodeShadow().catch((e) => ({ error: e.message }));
  const cmp = consistencyChecker(shadow, primary);
  eventBus.emit(cmp.match ? "SHADOW_MATCH_CONFIRMED" : "SHADOW_MISMATCH_DETECTED", { traceId, cmp });
  recordMigrationSample({ mismatch: !cmp.match, latencyMs: Date.now() - t0, failed: !!shadow.error });
  return primary;
}
