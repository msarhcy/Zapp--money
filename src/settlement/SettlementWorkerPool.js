import os from "os";
import { SettlementWorker } from "./SettlementWorker.js";
import { ensureSettlementSchema, claimNextJob } from "./settlementProcessor.js";
import { ensureSettlementDlqSchema } from "./dlq.js";
import { failureDomain } from "./failureDomain.js";
import { rebalancePartitions } from "./rebalanceEngine.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";

export class SettlementWorkerPool {
  constructor({ concurrency = Math.min(20, Math.max(5, os.cpus().length)), pollIntervalMs = 150, maxRetries = 5, logger = console } = {}) {
    this.concurrency = concurrency;
    this.pollIntervalMs = pollIntervalMs;
    this.maxRetries = maxRetries;
    this.logger = logger;
    this.workers = new Map();
    this.partitionMap = new Map();
    this.heartbeats = new Map();
    this.running = false;
  }

  async init() { await ensureSettlementSchema(); await ensureSettlementDlqSchema(); }

  assignPartitions() {
    const ids = [...this.workers.keys()];
    this.partitionMap.clear();
    for (let p = 0; p < Math.max(ids.length, 1); p++) this.partitionMap.set(p, ids[p % ids.length]);
  }

  registerWorker(workerId) {
    const worker = new SettlementWorker({ workerId, pollIntervalMs: this.pollIntervalMs, maxRetries: this.maxRetries, logger: this.logger, partitionResolver: (id) => this.getPartitionsForWorker(id) });
    this.workers.set(workerId, worker);
    this.heartbeats.set(workerId, Date.now());
    return worker;
  }

  async scaleTo(target) {
    const desired = Math.max(1, target);
    while (this.workers.size < desired) {
      const id = `settlement-worker-${this.workers.size + 1}`;
      const w = this.registerWorker(id);
      w.start();
    }
    while (this.workers.size > desired) {
      const id = [...this.workers.keys()].pop();
      this.workers.get(id)?.stop();
      this.workers.delete(id);
      this.heartbeats.delete(id);
    }
    this.assignPartitions();
    await rebalancePartitions([...this.workers.keys()]);
  }

  async start() {
    if (this.running) return;
    this.running = true;
    await this.init();
    await this.scaleTo(this.concurrency);
    this.monitorLoop();
    this.logger.info("settlement_worker_pool_started", { concurrency: this.workers.size });
  }

  async monitorLoop() {
    while (this.running) {
      try {
        const overloaded = await this.detectBackpressure();
        if (overloaded) {
          eventBus.emit(EVENT_TYPES.SETTLEMENT_BACKPRESSURE_DETECTED, { depth: overloaded });
          eventBus.emit(EVENT_TYPES.SETTLEMENT_THROTTLING_APPLIED, { depth: overloaded });
        }
        for (const [id] of this.workers) this.heartbeats.set(id, Date.now());
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  async detectBackpressure() {
    const { db } = await import("../db/index.js");
    const { rows } = await db.query("SELECT COUNT(*)::int AS c FROM settlement_queue WHERE status IN ('QUEUED','RETRYING')");
    return rows[0]?.c > 1000 ? rows[0].c : 0;
  }

  getPartitionsForWorker(workerId) {
    return [...this.partitionMap.entries()].filter(([, w]) => w === workerId).map(([p]) => p);
  }

  async stop() {
    this.running = false;
    for (const [, w] of this.workers) w.stop();
    this.workers.clear();
    this.partitionMap.clear();
    this.heartbeats.clear();
    this.logger.info("settlement_worker_pool_stopped");
  }

  get metrics() {
    const base = { processed: 0, failed: 0, retried: 0, skipped: 0, avgLatency: 0, currentLoad: 0, workerUtilization: {} };
    for (const [id, w] of this.workers) {
      base.processed += w.metrics.processed; base.failed += w.metrics.failed; base.retried += w.metrics.retried; base.skipped += w.metrics.skipped; base.avgLatency += w.metrics.avgLatency; base.currentLoad += w.metrics.currentLoad;
      base.workerUtilization[id] = w.metrics.currentLoad;
    }
    return base;
  }

  get activeWorkers() { return this.workers.size; }
}
