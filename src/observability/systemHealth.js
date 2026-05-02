import { metrics } from "./metrics.js";

export function computeSystemHealth() {
  const snap = metrics.snapshot();
  const c = snap.counters;
  const completed = c['settlements_completed_total:{}'] || 0;
  const failed = c['settlements_failed_total:{}'] || 0;
  const blocked = c['settlements_blocked_by_fraud_total:{}'] || 0;
  const retried = c['settlements_retried_total:{}'] || 0;
  const total = completed + failed + blocked;

  const successRate = total ? completed / total : 1;
  const retryRate = total ? retried / total : 0;
  const fraudBlockRate = total ? blocked / total : 0;
  const burn = Math.max((1 - successRate) * 10, retryRate * 4);
  const status = burn > 2 ? "CRITICAL" : burn > 1 ? "DEGRADED" : "HEALTHY";

  return { successRate, retryRate, fraudBlockRate, throughput: total, systemHealth: { status, errorBudgetBurnRate: burn } };
}
