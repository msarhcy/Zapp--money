import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { metrics } from "../observability/metrics.js";
import { getTraceContext } from "../observability/tracing.js";
import { appendAuditTrail } from "./auditTrail.js";
import { withFinancialLock } from "./globalFinancialLock.js";
import { verifyLedgerIntegrity } from "./ledgerIntegrityEngine.js";
import { globalFailureController } from "../resilience/failureController.js";
import { safetyController } from "../autonomy/safetyController.js";

const idempotencyCache = new Map();
const MAX_CACHE = 5000;

export const REPLAY_MODE = Object.freeze({ SAFE: "SAFE", COMMIT: "COMMIT", DRY_RUN: "DRY_RUN" });

async function ensureSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS financial_idempotency (
    id BIGSERIAL PRIMARY KEY,
    operation_key TEXT UNIQUE NOT NULL,
    transaction_id TEXT,
    settlement_id TEXT,
    replay_id TEXT,
    event_id TEXT,
    status TEXT NOT NULL,
    result JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

function makeKey(context) {
  return context.operationKey || [context.transactionId, context.settlementId, context.replayId, context.eventId].filter(Boolean).join(":");
}

async function checkIdempotency(key, executor) {
  if (idempotencyCache.has(key)) return idempotencyCache.get(key);
  const row = await executor.query(`SELECT * FROM financial_idempotency WHERE operation_key = $1 LIMIT 1`, [key]);
  if (row.rows[0]) idempotencyCache.set(key, row.rows[0]);
  return row.rows[0] || null;
}

function cacheSet(key, value) {
  idempotencyCache.set(key, value);
  if (idempotencyCache.size > MAX_CACHE) idempotencyCache.delete(idempotencyCache.keys().next().value);
}

export async function executeFinancialOperation(op, context = {}) {
  if (!globalFailureController.isWriteAllowed() || !safetyController.isWriteAllowed()) throw new Error("FINANCIAL_SAFE_MODE_ACTIVE");
  const trace = getTraceContext() || {};
  const key = makeKey(context);
  if (!key) throw new Error("MISSING_OPERATION_KEY");

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await ensureSchema(client);

    const existing = await checkIdempotency(key, client);
    if (existing?.status === "COMMITTED") {
      await client.query("ROLLBACK");
      metrics.inc("idempotency_hits_total");
      return existing.result;
    }

    const lockKey = context.transactionId || context.settlementId || key;
    const result = await withFinancialLock(lockKey, async () => {
      const beforeState = context.beforeStateFetcher ? await context.beforeStateFetcher(client) : {};
      if (context.validate) await context.validate(client);
      const opResult = context.replayMode === REPLAY_MODE.DRY_RUN ? { dryRun: true } : await op(client);
      const integrity = await verifyLedgerIntegrity(client);
      if (!integrity.valid) throw new Error("LEDGER_INTEGRITY_VIOLATION");
      const afterState = context.afterStateFetcher ? await context.afterStateFetcher(client) : {};
      await appendAuditTrail({
        traceId: trace.traceId || context.traceId,
        transactionId: context.transactionId,
        action: context.action || "financial_operation",
        beforeState,
        afterState,
        actor: context.actor || "system",
      }, client);
      return opResult;
    }, client);

    await client.query(
      `INSERT INTO financial_idempotency (operation_key, transaction_id, settlement_id, replay_id, event_id, status, result)
       VALUES ($1,$2,$3,$4,$5,'COMMITTED',$6::jsonb)
       ON CONFLICT (operation_key) DO UPDATE SET status='COMMITTED', result=EXCLUDED.result`,
      [key, context.transactionId || null, context.settlementId || null, context.replayId || null, context.eventId || null, JSON.stringify(result || {})]
    );

    await client.query("COMMIT");
    cacheSet(key, { status: "COMMITTED", result });
    eventBus.emit("FINANCIAL_OPERATION_COMMITTED", { transactionId: context.transactionId, settlementId: context.settlementId, traceId: trace.traceId || context.traceId });
    metrics.inc("financial_ops_committed_total");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    metrics.inc("financial_ops_rollback_total");
    throw error;
  } finally {
    client.release();
  }
}

export async function computeFinancialIntegrityScore() {
  const integrity = await verifyLedgerIntegrity();
  const m = metrics.snapshot();
  const failed = Number(m.counters['settlements_failed_total:{}'] || 0);
  const rollback = Number(m.counters['financial_ops_rollback_total:{}'] || 0);
  const idempotencyHits = Number(m.counters['idempotency_hits_total:{}'] || 0);
  const score = Math.max(0, 100 - (integrity.anomalies.length * 5) - failed - (rollback * 2) + Math.min(10, idempotencyHits * 0.1));
  metrics.set("FinancialIntegrityScore", score);
  return score;
}
