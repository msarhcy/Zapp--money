import { globalStateStore } from "./globalStateStore.js";

export function recordMigrationSample({ mismatch = false, divergence = false, latencyMs = 0, failed = false } = {}) {
  const st = globalStateStore.get();
  st.metrics.total += 1;
  if (mismatch) st.metrics.mismatch += 1;
  if (divergence) st.metrics.divergence += 1;
  if (failed) st.metrics.failures += 1;
  st.metrics.latencyMs.push(latencyMs);
  if (st.metrics.latencyMs.length > 1000) st.metrics.latencyMs.shift();
}

export function getMigrationStats() {
  const m = globalStateStore.get().metrics;
  const avgLatency = m.latencyMs.length ? m.latencyMs.reduce((a, b) => a + b, 0) / m.latencyMs.length : 0;
  return {
    mismatchRate: m.total ? m.mismatch / m.total : 0,
    divergenceRate: m.total ? m.divergence / m.total : 0,
    failureRate: m.total ? m.failures / m.total : 0,
    avgLatency,
  };
}
