import os from "os";
import { SettlementWorker } from "./SettlementWorker.js";
import { ensureSettlementSchema } from "./settlementProcessor.js";
import { ensureSettlementDlqSchema } from "./dlq.js";
import { eventBus } from "../events/eventBus.js";
import { db } from "../db/index.js";
import { metrics } from "../observability/metrics.js";
import { logger } from "../observability/logger.js";
import { EVENT_TYPES } from "../events/eventTypes.js";

export class SettlementWorkerPool {
  constructor({ concurrency = Math.min(20, Math.max(5, os.cpus().length)), pollIntervalMs = 150, maxRetries = 5, logger = console } = {}) {
    this.concurrency = concurrency;
    this.pollIntervalMs = pollIntervalMs;
    this.maxRetries = maxRetries;
    this.logger = logger;
    this.workers = [];
    this.running = false;
  }

  async init() {
    await ensureSettlementSchema();
    await ensureSettlementDlqSchema();

    eventBus.on(EVENT_TYPES.FRAUD_DECISION_MADE, async ({ payload }) => {
      if (!payload?.transactionId) return;
      const fraudDecision = String(payload.decision || "ALLOW").toUpperCase();
      const risk = Number(payload.risk || 0);
      const metadata = { fraudDecision, risk, confidence: payload.confidence ?? null, updatedAt: new Date().toISOString() };
      await db.query(
        `UPDATE settlement_queue
            SET risk_metadata = COALESCE(risk_metadata, '{}'::jsonb) || $1::jsonb,
                updated_at = NOW()
          WHERE transaction_id = $2`,
        [JSON.stringify(metadata), payload.transactionId]
      );
    });
  }

  async start() {
    if (this.running) return;
    this.running = true;
    await this.init();

    for (let i = 0; i < this.concurrency; i += 1) {
      const worker = new SettlementWorker({
        workerId: `settlement-worker-${i + 1}`,
        pollIntervalMs: this.pollIntervalMs,
        maxRetries: this.maxRetries,
        logger: this.logger,
      });
      this.workers.push(worker);
      worker.start();
    }

    this.poller = setInterval(async () => {
      const q = await db.query(`SELECT COUNT(*)::int AS c FROM settlement_queue WHERE status IN ('PENDING','FAILED')`);
      const d = await db.query(`SELECT COUNT(*)::int AS c FROM settlement_dlq`);
      metrics.set("queue_depth_current", Number(q.rows[0].c || 0));
      metrics.set("dlq_size", Number(d.rows[0].c || 0));
    }, 1000);
    logger.info("SETTLEMENT_POOL_STARTED", { concurrency: this.concurrency });
  }

  async stop() {
    this.running = false;
    for (const worker of this.workers) worker.stop();
    this.workers = [];
    if (this.poller) clearInterval(this.poller);
    logger.info("SETTLEMENT_POOL_STOPPED");
  }

  get metrics() {
    return this.workers.reduce((acc, worker) => {
      acc.processed += worker.metrics.processed;
      acc.failed += worker.metrics.failed;
      acc.retried += worker.metrics.retried;
      acc.skipped += worker.metrics.skipped;
      acc.avgLatencyMs += worker.metrics.avgLatencyMs;
      acc.fraudBlocked += worker.metrics.fraudBlocked || 0;
      return acc;
    }, { processed: 0, failed: 0, retried: 0, skipped: 0, fraudBlocked: 0, avgLatencyMs: 0 });
  }
}
