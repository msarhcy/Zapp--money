import { describe, it, expect } from "vitest";
import { createApiServer } from "../../api/server.js";

const deps = { consensusEngine: { startConsensus: async () => ({ decision: "COMMIT" }) }, replayEngine: { replayBatch: async () => ({ ok: true }) }, controlPlane: { emergencyOverride: async () => ({ ok: true }) } };

describe("control api", () => {
  it("allows admin mode switch", async () => {
    const app = createApiServer(deps); const s = app.listen(0);
    const res = await fetch(`http://127.0.0.1:${s.address().port}/control/mode`, { method: "POST", headers: { "content-type": "application/json", "x-api-key": "k", "x-role": "ADMIN" }, body: JSON.stringify({ mode: "DEGRADED" }) });
    expect([200,409]).toContain(res.status); s.close();
  });
});
