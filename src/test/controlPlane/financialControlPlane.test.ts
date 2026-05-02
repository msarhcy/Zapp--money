import { describe, it, expect } from "vitest";
import { evaluateSystemHealth } from "../../controlPlane/financialControlPlane.js";

describe("financial control plane evaluator", () => {
  const base = {
    ledger: { imbalanceDetected: false },
    infra: { dbLatency: 100, eventBusLag: 10 },
    fraud: { blockRate: 0.05 },
    resilience: { dlqSize: 10 },
    settlement: { latencyMs: 200, queueDepth: 50 },
  };

  it("DB slowdown throttles", () => {
    const out = evaluateSystemHealth({ ...base, infra: { ...base.infra, dbLatency: 1500 } }, { globalScore: 70 });
    expect(out.reasons).toContain("DB_SLOWDOWN");
  });
  it("fraud spike tightens", () => {
    const out = evaluateSystemHealth({ ...base, fraud: { blockRate: 0.5 } }, { globalScore: 70 });
    expect(out.recommendedActions[0].type).toBe("PAUSE_FRAUD_ML");
  });
  it("ledger mismatch enters failsafe", () => {
    const out = evaluateSystemHealth({ ...base, ledger: { imbalanceDetected: true } }, { globalScore: 90 });
    expect(out.state).toBe("FAILSAFE");
  });
  it("dlq overflow triggers replay", () => {
    const out = evaluateSystemHealth({ ...base, resilience: { dlqSize: 600 } }, { globalScore: 70 });
    expect(out.recommendedActions.some((a) => a.type === "TRIGGER_REPLAY")).toBe(true);
  });
  it("low score locks down", () => {
    const out = evaluateSystemHealth(base, { globalScore: 30 });
    expect(out.state).toBe("EMERGENCY_LOCKDOWN");
  });
});
