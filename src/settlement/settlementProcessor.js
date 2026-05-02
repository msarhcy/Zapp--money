import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import { debit, credit, getBalance, assertDoubleEntry } from "../services/ledger.service.js";
import { writeSettlementDlq } from "./dlq.js";
import { runWithTrace } from "../observability/tracing.js";
import { metrics } from "../observability/metrics.js";
import { logger } from "../observability/logger.js";
import { observabilityStream } from "../observability/eventTelemetry.js";
import { createCircuitBreaker } from "../resilience/circuitBreaker.js";
import { globalFailureController } from "../resilience/failureController.js";
import { executeFinancialOperation } from "../finance/financialConsistencyLayer.js";
import { evaluatePolicy } from "../controlPlane/policyEngine.js";

const settlementBreaker = createCircuitBreaker({ name: "settlement-service", zone: "SETTLEMENT_ZONE", failureThreshold: 0.2, successThreshold: 2, timeoutMs: 5000, halfOpenMaxCalls: 2 });
const ledgerBreaker = createCircuitBreaker({ name: "ledger-service", zone: "LEDGER_ZONE", failureThreshold: 0.15, successThreshold: 2, timeoutMs: 5000, halfOpenMaxCalls: 2 });
const dbWriterBreaker = createCircuitBreaker({ name: "db-writer", zone: "SETTLEMENT_ZONE", failureThreshold: 0.2, successThreshold: 2, timeoutMs: 3000, halfOpenMaxCalls: 2 });
globalFailureController.registerBreaker(settlementBreaker);
globalFailureController.registerBreaker(ledgerBreaker);
globalFailureController.registerBreaker(dbWriterBreaker);

const STATUS = Object.freeze({
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SETTLED: "SETTLED",
  FAILED: "FAILED",
});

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

function emitLifecycle(type, base) {
  eventBus.emit(type, base, { transactionId: base.transactionId });
}

function computeBackoffMs(retryCount, baseMs = 500, maxMs = 120000) {
  const jitter = Math.floor(Math.random() * 150);
  return Math.min(maxMs, baseMs * (2 ** retryCount)) + jitter;
}

export async function claimSettlementJob({ workerId, now = new Date() }, executor = db) {
  const result = await executor.query(
    `WITH picked AS (
      SELECT id
      FROM settlement_queue
      WHERE status IN ('PENDING','FAILED')
        AND COALESCE(available_at, NOW()) <= $2
        AND retry_count < 5
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    UPDATE settlement_queue sq
       SET status = $3,
           locked_by = $1,
           locked_at = NOW(),
           updated_at = NOW()
      FROM picked
     WHERE sq.id = picked.id
     RETURNING sq.*`,
    [workerId, now.toISOString(), STATUS.PROCESSING]
  );

  return result.rows[0] || null;
}

export async function processSettlementJob(job, { workerId, maxRetries = 5 } = {}) {
  if (!globalFailureController.isWriteAllowed()) throw new Error("GLOBAL_WRITE_BLOCKED");
  const policy = evaluatePolicy("SETTLEMENT_EXECUTE", { ledgerImbalance: false, systemMode: "NORMAL" });
  if (!policy.allowed) throw new Error(policy.reason);
  const startedAt = Date.now();
  const context = {
    transactionId: job.transaction_id,
    settlementId: job.id,
    workerId,
    timestamp: new Date().toISOString(),
    riskMetadata: job.risk_metadata || {},
  };

  return settlementBreaker.execute(() => runWithTrace({ transactionId: job.transaction_id, settlementId: job.id, workerId }, async () => {
  emitLifecycle("SETTLEMENT_STARTED", context);
  emitLifecycle(EVENT_TYPES.SETTLEMENT_PROCESSING, context);
  observabilityStream.emit("settlement.started", context);

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const locked = await client.query(
      `SELECT * FROM settlement_queue WHERE id = $1 FOR UPDATE`,
      [job.id]
    );
    if (!locked.rows.length) throw new Error("SETTLEMENT_GONE");
    const current = locked.rows[0];
    if (current.status !== STATUS.PROCESSING || current.locked_by !== workerId) {
      await client.query("ROLLBACK");
      return { ok: true, skipped: true, latencyMs: Date.now() - startedAt };
    }

    const fraudStarted = Date.now();
    metrics.observe("worker_stage_ms", Date.now()-fraudStarted, { stage: "fraud_check" });
    if (["BLOCK", "HIGH"].includes(String(current.risk_metadata?.fraudDecision || "").toUpperCase())) {
      metrics.inc("settlements_blocked_by_fraud_total");
      observabilityStream.emit("fraud.blocked", context);
      throw new Error("FRAUD_BLOCKED");
    }

    const govStarted = Date.now();
    const gov = systemGovernor.canExecute({ amount: Number(current.amount), risk: Number(current.risk_metadata?.risk || 0), type: "settlement" });
    metrics.observe("worker_stage_ms", Date.now()-govStarted, { stage: "governance_check" });
    if (!gov.ok) throw new Error(`GOVERNANCE_BLOCK:${gov.reason}`);

    const balCents = await getBalance(current.from_account, current.currency, client);
    const amountCents = Math.round(Number(current.amount) * 100);
    if (balCents < amountCents) throw new Error("INSUFFICIENT_FUNDS");

    const ledgerStarted = Date.now();
    await executeFinancialOperation(async () => {
      await ledgerBreaker.execute(() => debit(current.from_account, Number(current.amount), current.transaction_id, current.currency, client));
      metrics.inc("ledger_debits_total");
      await ledgerBreaker.execute(() => credit(current.to_account, Number(current.amount), current.transaction_id, current.currency, client));
      metrics.inc("ledger_credits_total");
      await assertDoubleEntry(current.transaction_id, client);
      return { posted: true };
    }, { operationKey: `settlement:${current.transaction_id}`, transactionId: current.transaction_id, settlementId: String(current.id), action: "settlement_ledger_post" });
    metrics.observe("worker_stage_ms", Date.now()-ledgerStarted, { stage: "ledger_execution" });
    observabilityStream.emit("ledger.executed", context);

    await client.query(
      `UPDATE settlement_queue
          SET status = $1, processed_at = NOW(), updated_at = NOW(), last_error = NULL
        WHERE id = $2`,
      [STATUS.SETTLED, current.id]
    );

    await client.query("COMMIT");
    const latencyMs = Date.now() - startedAt;
    metrics.inc("settlements_completed_total");
    metrics.observe("settlement_latency_ms", latencyMs);
    emitLifecycle(EVENT_TYPES.SETTLEMENT_COMPLETED, context);
    observabilityStream.emit("settlement.stage.completed", { ...context, stage: "completed", latencyMs });
    logger.info("SETTLEMENT_COMPLETED", { ...context, latencyMs });
    return { ok: true, skipped: false, latencyMs };
  } catch (error) {
    await client.query("ROLLBACK");
    const nextRetry = Number(job.retry_count || 0) + 1;
    metrics.inc("settlements_failed_total");
    const finalFailure = nextRetry >= maxRetries;
    const nextBackoffMs = computeBackoffMs(nextRetry);

    await db.query(
      `UPDATE settlement_queue
          SET status = $1,
              retry_count = retry_count + 1,
              last_error = $2,
              available_at = CASE WHEN $3 THEN available_at ELSE NOW() + ($4::text || ' milliseconds')::interval END,
              updated_at = NOW()
        WHERE id = $5`,
      [finalFailure ? STATUS.FAILED : STATUS.PENDING, error.message, finalFailure, String(nextBackoffMs), job.id]
    );

    if (!finalFailure) metrics.inc("settlements_retried_total");
    if (finalFailure) {
      await writeSettlementDlq({
        settlementId: job.id,
        transactionId: job.transaction_id,
        payload: job,
        failureReason: error.message,
        retryCount: nextRetry,
        workerId,
        lastStatus: STATUS.FAILED,
      });
    }

    const latencyMs = Date.now() - startedAt;
    emitLifecycle("SETTLEMENT_FAILED", { ...context, error: error.message, retryCount: nextRetry });
    observabilityStream.emit("settlement.failed", { ...context, error: error.message, retryCount: nextRetry });
    logger.error("SETTLEMENT_FAILED", { ...context, error: error.message, retryCount: nextRetry, latencyMs });
    return { ok: false, skipped: false, retried: !finalFailure, latencyMs, error: error.message, stage: "execution" };
  } finally {
    client.release();
  }
  }));
}
