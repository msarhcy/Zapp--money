import { claimNextJob, processJob } from "./settlementProcessor.js";

export class SettlementWorker {
  constructor({ workerId, pollIntervalMs = 150, maxRetries = 5, logger = console, partitionResolver = () => [] } = {}) {
    this.workerId = workerId;
    this.pollIntervalMs = pollIntervalMs;
    this.maxRetries = maxRetries;
    this.logger = logger;
    this.partitionResolver = partitionResolver;
    this.running = false;
    this.metrics = { processed: 0, failed: 0, retried: 0, skipped: 0, avgLatency: 0, currentLoad: 0 };
  }

  async tick() {
    const job = await claimNextJob({ workerId: this.workerId, maxRetries: this.maxRetries, partitionIds: this.partitionResolver(this.workerId) });
    if (!job) return false;
    this.metrics.currentLoad += 1;
    const result = await processJob(job, { workerId: this.workerId, maxRetries: this.maxRetries });
    if (result.skipped) this.metrics.skipped += 1;
    else if (result.ok) this.metrics.processed += 1;
    else { this.metrics.failed += 1; if (result.retried) this.metrics.retried += 1; }
    const total = this.metrics.processed + this.metrics.failed + this.metrics.skipped;
    this.metrics.avgLatency = total === 0 ? 0 : ((this.metrics.avgLatency * (total - 1)) + result.latencyMs) / total;
    this.metrics.currentLoad = Math.max(0, this.metrics.currentLoad - 1);
    return true;
  }

  async start() {
    if (this.running) return;
    this.running = true;
    while (this.running) {
      try {
        const worked = await this.tick();
        if (!worked) await new Promise((r) => setTimeout(r, this.pollIntervalMs));
      } catch (error) {
        this.metrics.currentLoad = 0;
        this.logger.error("settlement_worker_tick_failed", { workerId: this.workerId, error: error.message });
        await new Promise((r) => setTimeout(r, this.pollIntervalMs));
      }
    }
  }

  stop() { this.running = false; }
}
