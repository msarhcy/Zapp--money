import { verifyLedgerIntegrity } from "../finance/ledgerIntegrityEngine.js";
import { metrics } from "../observability/metrics.js";
import { eventBus } from "../events/eventBus.js";

let lastViolation = null;

export async function assertGlobalInvariants() {
  const integrity = await verifyLedgerIntegrity();
  if (!integrity.valid) {
    lastViolation = { type: "LEDGER_DRIFT", integrity, at: Date.now() };
    metrics.inc("invariant_violations_total");
    eventBus.emit("GLOBAL_INVARIANT_VIOLATION", { severity: integrity.severity, anomalies: integrity.anomalies.slice(0, 20), timestamp: new Date().toISOString() });
  }
  return { valid: integrity.valid, violations: integrity.anomalies };
}

export async function blockIfViolation() {
  const res = await assertGlobalInvariants();
  if (!res.valid) throw new Error("GLOBAL_INVARIANT_VIOLATION");
}

export function getLastViolation() { return lastViolation; }
