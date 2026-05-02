import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import { debit, credit, getBalance, assertDoubleEntry } from "../services/ledger.service.js";
import { writeSettlementDlq } from "./dlq.js";

export const STATUS = Object.freeze({
  QUEUED: "QUEUED",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  RETRYING: "RETRYING",
  DEAD_LETTER_QUEUE: "DEAD_LETTER_QUEUE",
});

const processingLocks = new Map();

export async function ensureSettlementSchema(executor = db) {
  await executor.query(`
    ALTER TABLE settlement_queue
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS available_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS locked_at TIMESTAMP,
      ADD COLUMN IF NOT EXISTS locked_by TEXT,
      ADD COLUMN IF NOT EXISTS risk_metadata JSONB DEFAULT '{}'::jsonb;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_settlement_queue_transaction_id_unique
      ON settlement_queue (transaction_id);

    CREATE INDEX IF NOT EXISTS idx_settlement_queue_pick
      ON settlement_queue (status, available_at, created_at);
  `);
}

function emit(type, payload) {
  eventBus.emit(type, payload, { transactionId: payload.transactionId, traceId: payload.traceId || null });
}

function backoffMs(retryCount, baseMs = 500, maxMs = 120000) {
  const jitter = Math.floor(Math.random() * 250);
  return Math.min(maxMs, baseMs * (2 ** retryCount)) + jitter;
}

export async function enqueueSettlement({ transactionId, fromAccount, toAccount, amount, currency = "ZAR", traceId = null, riskMetadata = {} }, executor = db) {
  const { rows } = await executor.query(
    `INSERT INTO settlement_queue (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at, updated_at, available_at, risk_metadata)
     VALUES ($1,$2,$3,$4,$5,$6,0,NOW(),NOW(),NOW(),$7::jsonb)
     ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
     RETURNING *`,
    [transactionId, fromAccount, toAccount, amount, currency, STATUS.QUEUED, JSON.stringify({ ...riskMetadata, traceId })]
  );
  emit(EVENT_TYPES.SETTLEMENT_QUEUED, { transactionId, traceId, status: STATUS.QUEUED, settlementId: rows[0]?.id || null });
  return rows[0];
}

export async function claimNextJob({ workerId, now = new Date(), maxRetries = 5 }, executor = db) {
  const result = await executor.query(
    `WITH picked AS (
      SELECT id FROM settlement_queue
      WHERE status IN ($3,$4,$5)
        AND COALESCE(available_at, NOW()) <= $2
        AND retry_count < $6
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    UPDATE settlement_queue sq
      SET status = $7, locked_by = $1, locked_at = NOW(), updated_at = NOW()
      FROM picked
      WHERE sq.id = picked.id
    RETURNING sq.*`,
    [workerId, now.toISOString(), STATUS.QUEUED, STATUS.RETRYING, STATUS.FAILED, maxRetries, STATUS.PROCESSING]
  );
  const job = result.rows[0] || null;
  if (job && processingLocks.has(job.transaction_id)) return null;
  if (job) processingLocks.set(job.transaction_id, workerId);
  return job;
}

export async function processJob(job, { workerId, maxRetries = 5 } = {}) {
  const startedAt = Date.now();
  const traceId = job.risk_metadata?.traceId || null;
  const transactionId = job.transaction_id;
  emit(EVENT_TYPES.SETTLEMENT_STARTED, { transactionId, traceId, workerId, settlementId: job.id });

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query("SELECT * FROM settlement_queue WHERE id = $1 FOR UPDATE", [job.id]);
    if (!locked.rows.length) throw new Error("SETTLEMENT_GONE");
    const current = locked.rows[0];
    if (current.status !== STATUS.PROCESSING || current.locked_by !== workerId) {
      await client.query("ROLLBACK");
      return { ok: true, skipped: true, latencyMs: Date.now() - startedAt };
    }

    const gov = systemGovernor.canExecute({ amount: Number(current.amount), risk: Number(current.risk_metadata?.risk || 0), type: "settlement" });
    if (!gov.ok) throw new Error(`GOVERNANCE_BLOCK:${gov.reason}`);

    const balCents = await getBalance(current.from_account, current.currency, client);
    const amountCents = Math.round(Number(current.amount) * 100);
    if (balCents < amountCents) throw new Error("INSUFFICIENT_FUNDS");

    await debit(current.from_account, Number(current.amount), current.transaction_id, current.currency, client);
    await credit(current.to_account, Number(current.amount), current.transaction_id, current.currency, client);
    await assertDoubleEntry(current.transaction_id, client);

    await client.query("UPDATE settlement_queue SET status=$1, processed_at=NOW(), updated_at=NOW(), last_error=NULL WHERE id=$2", [STATUS.COMPLETED, current.id]);
    await client.query("COMMIT");

    emit(EVENT_TYPES.SETTLEMENT_COMPLETED, { transactionId, traceId, workerId, settlementId: job.id, status: STATUS.COMPLETED });
    return { ok: true, skipped: false, latencyMs: Date.now() - startedAt };
  } catch (error) {
    await client.query("ROLLBACK");
    const nextRetry = Number(job.retry_count || 0) + 1;
    const isDlq = nextRetry >= maxRetries;
    const delayMs = backoffMs(nextRetry);

    await db.query(
      `UPDATE settlement_queue
       SET status = $1,
           retry_count = retry_count + 1,
           last_error = $2,
           available_at = CASE WHEN $3 THEN available_at ELSE NOW() + ($4::text || ' milliseconds')::interval END,
           updated_at = NOW()
       WHERE id = $5`,
      [isDlq ? STATUS.DEAD_LETTER_QUEUE : STATUS.RETRYING, error.message, isDlq, String(delayMs), job.id]
    );

    if (isDlq) {
      await writeSettlementDlq({ settlementId: job.id, transactionId, payload: job, failureReason: error.message, retryCount: nextRetry, workerId, lastStatus: STATUS.DEAD_LETTER_QUEUE });
      emit(EVENT_TYPES.SETTLEMENT_DLQ_PUSHED, { transactionId, traceId, workerId, retryCount: nextRetry, error: error.message });
    } else {
      emit(EVENT_TYPES.SETTLEMENT_RETRIED, { transactionId, traceId, workerId, retryCount: nextRetry, nextAttemptInMs: delayMs });
    }

    emit(EVENT_TYPES.SETTLEMENT_FAILED, { transactionId, traceId, workerId, retryCount: nextRetry, error: error.message });
    return { ok: false, skipped: false, retried: !isDlq, latencyMs: Date.now() - startedAt, error: error.message };
  } finally {
    processingLocks.delete(transactionId);
    client.release();
  }
}
