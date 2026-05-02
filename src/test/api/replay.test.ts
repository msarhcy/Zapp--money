import { describe, it, expect } from "vitest";
import { createApiServer } from "../../api/server.js";

const deps = { consensusEngine: { startConsensus: async () => ({ decision: "COMMIT" }) }, replayEngine: { replayBatch: async () => ({ ok: true }) }, controlPlane: { emergencyOverride: async () => ({ ok: true }) } };

describe("replay api", () => {
  it("blocks read_only replay", async () => {
    const app = createApiServer(deps); const s = app.listen(0);
    const res = await fetch(`http://127.0.0.1:${s.address().port}/replay/dlq`, { method: "POST", headers: { "x-api-key": "k", "x-role": "READ_ONLY" } });
    expect(res.status).toBe(403); s.close();
  });
});
