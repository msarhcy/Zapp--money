import { describe, it, expect } from "vitest";
import { assertWithinLimits } from "../../accounts/accountLimits.js";

describe("account limits", () => {
  it("exceeded per tx limit throws", async () => {
    await expect(assertWithinLimits("acc_x", 9999999)).rejects.toThrow();
  });
});
