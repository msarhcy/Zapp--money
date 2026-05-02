import { describe, it, expect } from "vitest";
import { createApiServer } from "../../api/server.js";

const deps = { consensusEngine: { startConsensus: async () => ({ decision: "COMMIT" }) }, replayEngine: { replayBatch: async () => ({ ok: true }) }, controlPlane: { emergencyOverride: async () => ({ ok: true }) } };

describe("transactions api", () => {
  it("rejects unauthorized", async () => {
    const app = createApiServer(deps); const s = app.listen(0);
    const url = `http://127.0.0.1:${s.address().port}/transactions`;
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transactionId: "t1", amount: 10 }) });
    expect(res.status).toBe(401); s.close();
  });
});
