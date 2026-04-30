const pool = require("../config/db");
const settlementService = require("../services/settlement.service");

/**
 * ==========================================
 * SETTLEMENT WORKER v1
 * Background payment processor
 * ==========================================
 */

const PROCESS_INTERVAL_MS = 3000; // 3 seconds polling

async function fetchPendingJobs() {
  const result = await pool.query(
    `SELECT * FROM settlement_queue
     WHERE status = 'PENDING'
     ORDER BY created_at ASC
     LIMIT 10
     FOR UPDATE SKIP LOCKED`
  );

  return result.rows;
}

async function markProcessing(id) {
  await pool.query(
    `UPDATE settlement_queue
     SET status = 'PROCESSING'
     WHERE id = $1`,
    [id]
  );
}

async function markFailed(id, reason = "FAILED") {
  await pool.query(
    `UPDATE settlement_queue
     SET status = $1
     WHERE id = $2`,
    [reason, id]
  );
}

async function markSettled(id) {
  await pool.query(
    `UPDATE settlement_queue
     SET status = 'SETTLED', processed_at = NOW()
     WHERE id = $1`,
    [id]
  );
}

/**
 * PROCESS SINGLE SETTLEMENT
 */
async function processJob(job) {
  try {
    await markProcessing(job.id);

    // ================================
    // RISK CHECK REVALIDATION
    // ================================
    if (job.risk_score > 0.9) {
      return markFailed(job.id, "BLOCKED_RISK");
    }

    if (job.amount <= 0) {
      return markFailed(job.id, "INVALID_AMOUNT");
    }

    // ================================
    // FX VALIDATION HOOK (future upgrade)
    // ================================
    if (!job.fx_rate) {
      return markFailed(job.id, "MISSING_FX");
    }

    // ================================
    // FINALIZE SETTLEMENT
    // ================================
    await markSettled(job.id);

    console.log(`✅ Settled transaction: ${job.transaction_id}`);

    return true;

  } catch (err) {
    console.error("❌ Settlement error:", err.message);

    await markFailed(job.id, "SYSTEM_ERROR");

    return false;
  }
}

/**
 * MAIN WORKER LOOP
 */
async function startWorker() {
  console.log("⚡ Settlement Worker started...");

  setInterval(async () => {
    try {
      const jobs = await fetchPendingJobs();

      if (jobs.length === 0) return;

      console.log(`📦 Processing ${jobs.length} settlement jobs...`);

      for (const job of jobs) {
        await processJob(job);
      }

    } catch (err) {
      console.error("Worker loop error:", err.message);
    }
  }, PROCESS_INTERVAL_MS);
}

module.exports = {
  startWorker
};