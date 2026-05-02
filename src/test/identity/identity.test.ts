import { describe, it, expect } from "vitest";
import { verifyToken } from "../../identity/authService.js";

describe("identity auth", () => {
  it("invalid token rejected", () => {
    expect(verifyToken("bad.token")).toBeNull();
  });
});
