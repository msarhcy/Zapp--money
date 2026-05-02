import { featureFlags } from "../controlPlane/featureFlags.js";

const BLOCKED_PATTERNS = ["transfer_funds", "top_up_wallet", "process_purchase"];

export function assertNoSupabaseWrite(queryName = "") {
  if (!featureFlags.USE_SUPABASE_WRITE && BLOCKED_PATTERNS.includes(queryName)) {
    throw new Error(`SUPABASE_WRITE_BLOCKED:${queryName}`);
  }
}

export function freezeSupabaseWrites() {
  featureFlags.USE_SUPABASE_WRITE = false;
  featureFlags.USE_NODE_LEDGER = true;
}
