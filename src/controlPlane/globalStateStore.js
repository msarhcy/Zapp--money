import { db } from "../db/index.js";

const DEFAULT_STATE = {
  systemMode: "NORMAL",
  consensusMode: "STRICT",
  settlementMode: "ACTIVE",
  replayMode: "AUTO",
  fraudMode: "NORMAL",
  lastUpdatedAt: new Date().toISOString(),
  version: 1,
};

export async function ensureGlobalStateSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS control_plane_state (
    id INT PRIMARY KEY,
    state JSONB NOT NULL,
    version BIGINT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

export async function getGlobalState(executor = db) {
  await ensureGlobalStateSchema(executor);
  const r = await executor.query(`SELECT * FROM control_plane_state WHERE id = 1`);
  if (!r.rows[0]) {
    await executor.query(`INSERT INTO control_plane_state (id, state, version) VALUES (1,$1::jsonb,1)`, [JSON.stringify(DEFAULT_STATE)]);
    return DEFAULT_STATE;
  }
  return r.rows[0].state;
}

export async function updateGlobalState(patch, expectedVersion = null, executor = db) {
  const current = await getGlobalState(executor);
  const next = { ...current, ...patch, lastUpdatedAt: new Date().toISOString(), version: Number(current.version || 1) + 1 };
  const query = expectedVersion == null
    ? `UPDATE control_plane_state SET state = $1::jsonb, version = $2, updated_at = NOW() WHERE id = 1`
    : `UPDATE control_plane_state SET state = $1::jsonb, version = $2, updated_at = NOW() WHERE id = 1 AND version = $3`;
  const params = expectedVersion == null ? [JSON.stringify(next), next.version] : [JSON.stringify(next), next.version, expectedVersion];
  const res = await executor.query(query, params);
  if (expectedVersion != null && res.rowCount === 0) throw new Error("STATE_VERSION_CONFLICT");
  return next;
}
