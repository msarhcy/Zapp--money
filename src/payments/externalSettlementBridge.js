import { db } from "../db/index.js";

export async function ensureExternalTxSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS external_transactions (
    id BIGSERIAL PRIMARY KEY,
    internal_tx_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    external_ref TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE(internal_tx_id, provider)
  )`);
}

export async function mapExternalTransaction({ internalTxId, provider, externalRef, status = "PENDING" }, executor = db) {
  await ensureExternalTxSchema(executor);
  const r = await executor.query(`INSERT INTO external_transactions (internal_tx_id,provider,external_ref,status)
  VALUES ($1,$2,$3,$4) ON CONFLICT (internal_tx_id,provider) DO UPDATE SET status=EXCLUDED.status RETURNING *`, [internalTxId, provider, externalRef, status]);
  return r.rows[0];
}

export async function updateExternalStatus(internalTxId, provider, status, executor = db) {
  await ensureExternalTxSchema(executor);
  await executor.query(`UPDATE external_transactions SET status=$3 WHERE internal_tx_id=$1 AND provider=$2`, [internalTxId, provider, status]);
}
