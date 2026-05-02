import { consistencyChecker } from "./consistencyChecker.js";
import { recordMigrationSample } from "../controlPlane/migrationMonitor.js";

export async function executeDualWrite({ nodeWrite, supabaseWrite }) {
  const t0 = Date.now();
  const nodeResult = await nodeWrite();
  const supabaseResult = await supabaseWrite();
  const cmp = consistencyChecker(nodeResult, supabaseResult);
  recordMigrationSample({ mismatch: !cmp.match, latencyMs: Date.now() - t0 });
  return { authoritative: nodeResult, compatibility: supabaseResult, match: cmp.match };
}
