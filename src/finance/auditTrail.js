import { db } from "../db/index.js";

export async function ensureAuditTrailSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS financial_audit_trail (
    id BIGSERIAL PRIMARY KEY,
    trace_id TEXT,
    transaction_id TEXT,
    action TEXT NOT NULL,
    before_state JSONB,
    after_state JSONB,
    actor TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

export async function appendAuditTrail(entry, executor = db) {
  await ensureAuditTrailSchema(executor);
  await executor.query(
    `INSERT INTO financial_audit_trail (trace_id, transaction_id, action, before_state, after_state, actor)
     VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6)`,
    [entry.traceId || null, entry.transactionId || null, entry.action, JSON.stringify(entry.beforeState || {}), JSON.stringify(entry.afterState || {}), entry.actor || "system"]
  );
}
