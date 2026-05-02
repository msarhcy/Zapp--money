import { describe, it, expect } from "vitest";
import { evaluatePolicy } from "../../controlPlane/policyEngine.js";

describe("global state authority policies", () => {
  it("blocks settlement on ledger imbalance", () => {
    const res = evaluatePolicy("SETTLEMENT_EXECUTE", { ledgerImbalance: true, systemMode: "NORMAL" });
    expect(res.allowed).toBe(false);
  });

  it("blocks consensus on split brain", () => {
    const res = evaluatePolicy("CONSENSUS_START", { splitBrain: true, systemMode: "NORMAL" });
    expect(res.allowed).toBe(false);
  });

  it("blocks replay on critical", () => {
    const res = evaluatePolicy("REPLAY_COMMIT", { splitBrain: false, systemMode: "CRITICAL" });
    expect(res.allowed).toBe(false);
  });
});
