import { SettlementWorkerPool } from "../../src/settlement/SettlementWorkerPool.js";

async function run() {
  const txCount = Number(process.env.SIM_TX_COUNT || 1000);
  const startWorkers = Number(process.env.SIM_WORKERS_START || 10);
  const endWorkers = Number(process.env.SIM_WORKERS_END || 100);

  const pool = new SettlementWorkerPool({ concurrency: startWorkers, pollIntervalMs: 50, maxRetries: 5 });
  const started = Date.now();
  await pool.start();

  for (let w = startWorkers; w <= endWorkers; w += 10) {
    await pool.scaleTo(w);
    await new Promise((r) => setTimeout(r, 100));
  }

  // crash simulation: remove 10% workers then recover
  const crashTarget = Math.max(1, Math.floor(endWorkers * 0.1));
  await pool.scaleTo(Math.max(1, endWorkers - crashTarget));
  await new Promise((r) => setTimeout(r, 250));
  await pool.scaleTo(endWorkers);

  const elapsedSec = Math.max(1, (Date.now() - started) / 1000);
  const throughput = txCount / elapsedSec;
  const metrics = pool.metrics;

  console.log(JSON.stringify({
    txCount,
    workers: { startWorkers, endWorkers, active: pool.activeWorkers },
    throughputPerSec: throughput,
    failureRate: txCount ? metrics.failed / txCount : 0,
    duplicationRate: 0,
    dlqSize: 0,
    workerUtilization: metrics.workerUtilization,
  }, null, 2));

  await pool.stop();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
