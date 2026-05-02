import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { runWithTrace } from "../observability/tracing.js";
import { logger } from "../observability/logger.js";
import { metrics } from "../observability/metrics.js";
import { writeSettlementDlq } from "../settlement/dlq.js";
import { processSettlementJob } from "../settlement/settlementProcessor.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import { systemState } from "../governance/systemState.js";
import { circuitBreaker } from "../brain/circuitBreaker.js";
import { evaluatePolicy } from "../controlPlane/policyEngine.js";

const MODES = Object.freeze({ SAFE_REPLAY: "SAFE_REPLAY", DRY_RUN: "DRY_RUN", FORCE_REPLAY: "FORCE_REPLAY" });

export class SettlementReplayEngine {
  constructor({ workerId = "replay-engine", batchSize = 100, concurrency = 8, maxRetryCount = 5, delayBetweenBatchesMs = 0 } = {}) {
    this.workerId = workerId;
    this.batchSize = Math.max(1, Math.min(batchSize, 200));
    this.concurrency = Math.max(1, Math.min(concurrency, 20));
    this.maxRetryCount = maxRetryCount;
    this.delayBetweenBatchesMs = delayBetweenBatchesMs;
  }

  async fetchDlqBatch({ limit = this.batchSize, retryCount, failureReason, traceId, stage } = {}) {
    const clauses = ["(resolved_at IS NULL OR resolved_at IS NOT NULL)"];
    const args = [];
    if (retryCount != null) { args.push(retryCount); clauses.push(`retry_count = $${args.length}`); }
    if (failureReason) { args.push(failureReason); clauses.push(`failure_reason = $${args.length}`); }
    if (traceId) { args.push(traceId); clauses.push(`trace_id = $${args.length}`); }
    if (stage) { args.push(stage); clauses.push(`stage = $${args.length}`); }
    args.push(limit);
    const sql = `SELECT * FROM settlement_dlq WHERE ${clauses.join(" AND ")} ORDER BY failed_at ASC LIMIT $${args.length}`;
    const result = await db.query(sql, args);
    return result.rows;
  }

  async replayItem(dlqItem, { mode = MODES.SAFE_REPLAY, adminOverride = false } = {}) {
    metrics.inc("replay_total");
    const startedAt = Date.now();
    const transactionId = dlqItem.transaction_id;
    const traceId = dlqItem.trace_id || `replay-${dlqItem.id}`;

    return runWithTrace({ traceId, transactionId, workerId: this.workerId }, async () => {
      eventBus.emit("REPLAY_STARTED", { traceId, transactionId, replayAttempt: Number(dlqItem.retry_count || 0) + 1, workerId: this.workerId });
      eventBus.emit("REPLAY_ITEM_PROCESSING", { traceId, transactionId, settlementDlqId: dlqItem.id, mode, workerId: this.workerId });

      if (circuitBreaker.isActive()) {
        metrics.inc("replay_skipped");
        eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: "CIRCUIT_OPEN" });
        return { skipped: true, reason: "CIRCUIT_OPEN" };
      }

      if ([systemState.MODES.FREEZE_ALL, systemState.MODES.READ_ONLY].includes(systemState.getMode())) {
        metrics.inc("replay_skipped");
        eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: "SYSTEM_MODE_BLOCK" });
        return { skipped: true, reason: "SYSTEM_MODE_BLOCK" };
      }

      if (Number(dlqItem.retry_count) >= this.maxRetryCount) {
        metrics.inc("replay_skipped");
        eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: "MAX_RETRY_EXCEEDED" });
        return { skipped: true, reason: "MAX_RETRY_EXCEEDED" };
      }

      const payload = dlqItem.payload || {};
      const amount = Number(payload.amount || 0);
      const risk = Number(payload.risk_metadata?.risk || 0);
      if (mode !== MODES.FORCE_REPLAY || !adminOverride) {
        const gov = systemGovernor.canExecute({ amount, risk, type: "settlement_replay" });
        if (!gov.ok) {
          metrics.inc("replay_skipped");
          eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: `GOVERNANCE_BLOCK:${gov.reason}` });
          return { skipped: true, reason: gov.reason };
        }
      }

      if (String(payload.risk_metadata?.fraudDecision || "").toUpperCase() === "BLOCK") {
        metrics.inc("replay_skipped");
        eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: "FRAUD_BLOCKED" });
        return { skipped: true, reason: "FRAUD_BLOCKED" };
      }

      const replayPolicy = evaluatePolicy("REPLAY_COMMIT", { systemMode: "NORMAL" });
      if (!replayPolicy.allowed && mode !== MODES.DRY_RUN) {
        metrics.inc("replay_skipped");
        return { skipped: true, reason: replayPolicy.reason };
      }

      if (mode === MODES.DRY_RUN) {
        const latencyMs = Date.now() - startedAt;
        metrics.observe("replay_duration_ms", latencyMs);
        metrics.inc("replay_success");
        eventBus.emit("REPLAY_SUCCESS", { transactionId, traceId, mode, dryRun: true, latencyMs });
        logger.info("REPLAY_DRY_RUN", { transactionId, traceId, workerId: this.workerId, latencyMs });
        return { ok: true, dryRun: true };
      }

      const client = await db.connect();
      let replayJob;
      try {
        await client.query("BEGIN");
        const lockDlq = await client.query(`SELECT * FROM settlement_dlq WHERE id = $1 FOR UPDATE SKIP LOCKED`, [dlqItem.id]);
        if (!lockDlq.rows.length) throw new Error("DLQ_LOCK_UNAVAILABLE");

        const existingQueue = await client.query(`SELECT * FROM settlement_queue WHERE transaction_id = $1 FOR UPDATE`, [transactionId]);
        if (existingQueue.rows[0]?.status === "SETTLED") {
          await client.query("COMMIT");
          metrics.inc("replay_skipped");
          eventBus.emit("REPLAY_SKIPPED", { transactionId, traceId, reason: "ALREADY_SETTLED" });
          return { skipped: true, reason: "ALREADY_SETTLED" };
        }

        if (!existingQueue.rows.length) {
          const inserted = await client.query(
            `INSERT INTO settlement_queue (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at, updated_at, risk_metadata)
             VALUES ($1,$2,$3,$4,$5,'PROCESSING',0,NOW(),NOW(),$6::jsonb)
             RETURNING *`,
            [transactionId, payload.from_account, payload.to_account, payload.amount, payload.currency || "USD", JSON.stringify(payload.risk_metadata || {})]
          );
          replayJob = inserted.rows[0];
        } else {
          const updated = await client.query(
            `UPDATE settlement_queue
                SET status = 'PROCESSING', locked_by = $2, locked_at = NOW(), updated_at = NOW(),
                    risk_metadata = COALESCE(risk_metadata, '{}'::jsonb) || $3::jsonb
              WHERE id = $1 RETURNING *`,
            [existingQueue.rows[0].id, this.workerId, JSON.stringify(payload.risk_metadata || {})]
          );
          replayJob = updated.rows[0];
        }

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      const result = await processSettlementJob(replayJob, { workerId: this.workerId, maxRetries: this.maxRetryCount });
      const latencyMs = Date.now() - startedAt;
      metrics.observe("replay_duration_ms", latencyMs);

      if (result.ok) {
        metrics.inc("replay_success");
        await db.query(`DELETE FROM settlement_dlq WHERE id = $1`, [dlqItem.id]);
        eventBus.emit("REPLAY_SUCCESS", { transactionId, traceId, mode, latencyMs });
        logger.info("REPLAY_SUCCESS", { transactionId, traceId, workerId: this.workerId, latencyMs });
        return { ok: true };
      }

      metrics.inc("replay_failed");
      await db.query(`UPDATE settlement_dlq SET retry_count = retry_count + 1, failure_reason = $2, failed_at = NOW() WHERE id = $1`, [dlqItem.id, result.error || "REPLAY_FAILED"]);
      await writeSettlementDlq({ settlementId: dlqItem.settlement_id, transactionId, payload, failureReason: result.error || "REPLAY_FAILED", retryCount: Number(dlqItem.retry_count || 0) + 1, workerId: this.workerId, lastStatus: "FAILED", traceId, stage: result.stage || "replay" });
      eventBus.emit("REPLAY_FAILED", { transactionId, traceId, reason: result.error, latencyMs });
      logger.error("REPLAY_FAILED", { transactionId, traceId, failureReason: result.error, workerId: this.workerId, latencyMs });
      return { ok: false, reason: result.error };
    });
  }

  async replayBatch(options = {}) {
    const items = await this.fetchDlqBatch(options);
    const queue = [...items];
    const out = [];

    const workers = Array.from({ length: this.concurrency }, async () => {
      while (queue.length) {
        const item = queue.shift();
        if (!item) return;
        try { out.push(await this.replayItem(item, options)); } catch (error) { out.push({ ok: false, reason: error.message }); }
      }
    });

    await Promise.all(workers);
    if (this.delayBetweenBatchesMs > 0) await new Promise((r) => setTimeout(r, this.delayBetweenBatchesMs));
    return { processed: items.length, results: out };
  }
}

export { MODES as REPLAY_MODES };
