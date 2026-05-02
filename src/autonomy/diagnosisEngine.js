export function diagnoseSnapshot(snapshot) {
  const causes = [];
  const affected = new Set();

  if (snapshot.infra.dbLatency > 800 && snapshot.settlement.latencyMs > 1200) {
    causes.push("DB_LATENCY_SPIKE");
    affected.add("infra"); affected.add("settlement");
  }
  if (snapshot.fraud.blockRate > 0.35 && snapshot.fraud.avgRiskScore > 0.7) {
    causes.push("FRAUD_STORM");
    affected.add("fraud");
  }
  if (snapshot.ledger.imbalanceDetected) {
    causes.push("LEDGER_IMBALANCE");
    affected.add("ledger");
  }
  if (snapshot.settlement.queueDepth > 1000 && snapshot.settlement.retryRate > 0.15) {
    causes.push("QUEUE_BACKPRESSURE");
    affected.add("settlement");
  }
  if (snapshot.resilience.circuitOpenCount > 2 && snapshot.infra.eventBusLag > 200) {
    causes.push("CIRCUIT_FLAPPING");
    affected.add("resilience"); affected.add("eventBus");
  }

  const severity = causes.length >= 4 ? "CRITICAL" : causes.length >= 3 ? "HIGH" : causes.length >= 2 ? "MEDIUM" : causes.length === 1 ? "LOW" : "LOW";
  const confidence = Math.min(0.98, causes.length * 0.22 + (snapshot.settlement.queueDepth > 500 ? 0.1 : 0));

  return { rootCause: causes, severity, confidence, affectedSubsystems: [...affected] };
}
