import { db } from "../db/index.js";

const CREATE_DLQ_SQL = `
CREATE TABLE IF NOT EXISTS settlement_dlq (
  id BIGSERIAL PRIMARY KEY,
  settlement_id BIGINT,
  transaction_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  failure_reason TEXT NOT NULL,
  failed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  retry_count INT NOT NULL DEFAULT 0,
  worker_id TEXT,
  last_status TEXT,
  trace_id TEXT,
  stage TEXT
);
CREATE INDEX IF NOT EXISTS idx_settlement_dlq_txid ON settlement_dlq (transaction_id);
`;

export async function ensureSettlementDlqSchema(executor = db) {
  await executor.query(CREATE_DLQ_SQL);
}

export async function writeSettlementDlq({ settlementId = null, transactionId, payload = {}, failureReason, retryCount = 0, workerId = null, lastStatus = null, traceId = null, stage = null }, executor = db) {
  await ensureSettlementDlqSchema(executor);
  await executor.query(
    `INSERT INTO settlement_dlq (settlement_id, transaction_id, payload, failure_reason, retry_count, worker_id, last_status)
     VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7)`,
    [settlementId, transactionId, JSON.stringify(payload || {}), failureReason, retryCount, workerId, lastStatus]
  );
}
