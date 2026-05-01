import { describe, it, expect } from "vitest";
import { systemState } from "../governance/systemState.js";
import { systemGovernor } from "../governance/systemGovernor.js";

describe("governance", () => {
  it("switches system mode", () => {
    const ok = systemState.setMode(systemState.MODES.SAFE_MODE, "test");
    expect(ok).toBe(true);
    expect(systemState.getMode()).toBe(systemState.MODES.SAFE_MODE);
    systemState.setMode(systemState.MODES.NORMAL, "reset");
  });

  it("blocks execution in freeze mode", () => {
    systemState.setMode(systemState.MODES.FREEZE_ALL, "test");
    const res = systemGovernor.canExecute({ amount: 100, risk: 0.1, type: "brain_move" });
    expect(res.ok).toBe(false);
    systemState.setMode(systemState.MODES.NORMAL, "reset");
  });
});
