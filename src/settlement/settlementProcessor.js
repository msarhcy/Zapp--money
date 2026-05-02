import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import { debit, credit, getBalance, assertDoubleEntry } from "../services/ledger.service.js";
import { writeSettlementDlq } from "./dlq.js";
import { withTransactionLock } from "../globalFinancialLock.js";
import { assignShard } from "./settlementQueueShard.js";

export const STATUS = Object.freeze({ QUEUED: "QUEUED", PROCESSING: "PROCESSING", COMPLETED: "COMPLETED", FAILED: "FAILED", RETRYING: "RETRYING", DEAD_LETTER_QUEUE: "DEAD_LETTER_QUEUE" });

export async function ensureSettlementSchema(executor = db) {
  await executor.query(`ALTER TABLE settlement_queue
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS available_at TIMESTAMP DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS locked_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS locked_by TEXT,
    ADD COLUMN IF NOT EXISTS risk_metadata JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS shard_key TEXT,
    ADD COLUMN IF NOT EXISTS partition_id INT DEFAULT 0,
    ADD COLUMN IF NOT EXISTS region TEXT DEFAULT 'global',
    ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'normal';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_settlement_queue_transaction_id_unique ON settlement_queue (transaction_id);
    CREATE INDEX IF NOT EXISTS idx_settlement_queue_pick ON settlement_queue (status, available_at, created_at);
  `);
}

const emit = (type, payload) => eventBus.emit(type, payload, { transactionId: payload.transactionId, traceId: payload.traceId || null });
const backoffMs = (retryCount) => Math.min(120000, 500 * (2 ** retryCount)) + Math.floor(Math.random() * 250);

export async function enqueueSettlement({ transactionId, fromAccount, toAccount, amount, currency = "ZAR", traceId = null, riskMetadata = {}, region = "global", priority = "normal", partitions = 16 }, executor = db) {
  const { rows } = await executor.query(`INSERT INTO settlement_queue (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at, updated_at, available_at, risk_metadata, region, priority)
    VALUES ($1,$2,$3,$4,$5,$6,0,NOW(),NOW(),NOW(),$7::jsonb,$8,$9)
    ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
    RETURNING *`, [transactionId, fromAccount, toAccount, amount, currency, STATUS.QUEUED, JSON.stringify({ ...riskMetadata, traceId }), region, priority]);
  await assignShard({ transactionId, region, priority, partitions });
  emit(EVENT_TYPES.SETTLEMENT_QUEUED, { transactionId, traceId, settlementId: rows[0]?.id });
  return rows[0];
}

export async function claimNextJob({ workerId, partitionIds = [], now = new Date(), maxRetries = 5 }, executor = db) {
  const partitionFilter = partitionIds.length ? `AND partition_id = ANY($7::int[])` : "";
  const params = [workerId, now.toISOString(), STATUS.QUEUED, STATUS.RETRYING, STATUS.FAILED, maxRetries];
  if (partitionIds.length) params.push(partitionIds);
  const sql = `WITH picked AS (
      SELECT id FROM settlement_queue
      WHERE status IN ($3,$4,$5)
        AND COALESCE(available_at, NOW()) <= $2
        AND retry_count < $6
        ${partitionFilter}
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED LIMIT 1)
    UPDATE settlement_queue sq SET status=$3, locked_by=$1, locked_at=NOW(), updated_at=NOW()
      FROM picked WHERE sq.id = picked.id RETURNING sq.*`;
  const { rows } = await executor.query(sql, params);
  const job = rows[0] || null;
  if (job) emit(EVENT_TYPES.SETTLEMENT_ASSIGNED, { transactionId: job.transaction_id, workerId, partitionId: job.partition_id, traceId: job.risk_metadata?.traceId || null });
  return job;
}

export async function processJob(job, { workerId, maxRetries = 5 } = {}) {
  const startedAt = Date.now();
  const traceId = job.risk_metadata?.traceId || null;
  const transactionId = job.transaction_id;
  emit(EVENT_TYPES.SETTLEMENT_STARTED, { transactionId, workerId, traceId, partitionId: job.partition_id });

  try {
    return await withTransactionLock(transactionId, async (client) => {
      await client.query("BEGIN");
      const currentQ = await client.query("SELECT * FROM settlement_queue WHERE id=$1 FOR UPDATE", [job.id]);
      if (!currentQ.rows.length) throw new Error("SETTLEMENT_GONE");
      const current = currentQ.rows[0];
      if (current.status === STATUS.COMPLETED) { await client.query("ROLLBACK"); return { ok: true, skipped: true, latencyMs: Date.now() - startedAt }; }

      const already = await client.query("SELECT 1 FROM wallet_ledger WHERE transaction_id=$1 AND entry_type IN ('DEBIT','CREDIT') LIMIT 1", [transactionId]);
      if (already.rows.length) {
        await client.query("UPDATE settlement_queue SET status=$1, updated_at=NOW(), last_error=NULL WHERE id=$2", [STATUS.COMPLETED, current.id]);
        await client.query("COMMIT");
        emit(EVENT_TYPES.SETTLEMENT_COMPLETED, { transactionId, workerId, traceId, idempotentSkip: true });
        return { ok: true, skipped: true, latencyMs: Date.now() - startedAt };
      }

      const gov = systemGovernor.canExecute({ amount: Number(current.amount), risk: Number(current.risk_metadata?.risk || 0), type: "settlement" });
      if (!gov.ok) throw new Error(`GOVERNANCE_BLOCK:${gov.reason}`);
      const balCents = await getBalance(current.from_account, current.currency, client);
      const amountCents = Math.round(Number(current.amount) * 100);
      if (balCents < amountCents) throw new Error("INSUFFICIENT_FUNDS");
      await debit(current.from_account, Number(current.amount), transactionId, current.currency, client);
      await credit(current.to_account, Number(current.amount), transactionId, current.currency, client);
      await assertDoubleEntry(transactionId, client);
      await client.query("UPDATE settlement_queue SET status=$1, processed_at=NOW(), updated_at=NOW(), last_error=NULL WHERE id=$2", [STATUS.COMPLETED, current.id]);
      await client.query("COMMIT");
      emit(EVENT_TYPES.SETTLEMENT_COMPLETED, { transactionId, workerId, traceId, latencyMs: Date.now() - startedAt });
      return { ok: true, skipped: false, latencyMs: Date.now() - startedAt };
    });
  } catch (error) {
    const nextRetry = Number(job.retry_count || 0) + 1;
    const dlq = nextRetry >= maxRetries;
    const delay = backoffMs(nextRetry);
    await db.query("UPDATE settlement_queue SET status=$1, retry_count=retry_count+1, last_error=$2, available_at=CASE WHEN $3 THEN available_at ELSE NOW() + ($4::text || ' milliseconds')::interval END, updated_at=NOW() WHERE id=$5", [dlq ? STATUS.DEAD_LETTER_QUEUE : STATUS.RETRYING, error.message, dlq, String(delay), job.id]);
    if (dlq) {
      await writeSettlementDlq({ settlementId: job.id, transactionId, payload: job, failureReason: error.message, retryCount: nextRetry, workerId, lastStatus: STATUS.DEAD_LETTER_QUEUE });
      emit(EVENT_TYPES.SETTLEMENT_DLQ_PUSHED, { transactionId, traceId, workerId, retryCount: nextRetry, error: error.message });
    } else {
      emit(EVENT_TYPES.SETTLEMENT_RETRIED, { transactionId, traceId, workerId, retryCount: nextRetry, nextAttemptInMs: delay });
    }
    emit(EVENT_TYPES.SETTLEMENT_FAILED, { transactionId, traceId, workerId, retryCount: nextRetry, error: error.message });
    return { ok: false, retried: !dlq, skipped: false, latencyMs: Date.now() - startedAt, error: error.message };
  }
}


export async function consumePartitionEvents(eventLog, partition, fromOffset = 0, handler = async () => {}) {
  const events = eventLog.readPartition(partition, fromOffset);
  for (const event of events.sort((a,b)=>a.offset-b.offset)) {
    await handler(event);
  }
  return events.length;
}
