import { runSettlementBatch } from "../services/settlement.service.js";
import { broadcast } from "../realtime/socket.server.js";

/* =========================================================
   SETTLEMENT WORKER (REAL-TIME FINTECH ENGINE)
========================================================= */

console.log("🚀 STRIPE PRO v5 SETTLEMENT WORKER STARTED");

/* =========================================================
   CORE PROCESS LOOP
========================================================= */
async function processBatch() {
  try {
    const result = await runSettlementBatch();

    console.log("💰 Batch processed:", result.processed);

    /* =========================================================
       REAL-TIME EVENT STREAM (WEB SOCKET BROADCAST)
    ========================================================= */
    broadcast("settlement_batch_completed", {
      processed: result.processed,
      results: result.results,
      timestamp: new Date().toISOString(),
    });

    /* Emit per-transaction events (Stripe Radar style visibility) */
    for (const r of result.results) {
      broadcast("settlement_processing", {
        transactionId: r.id,
        success: r.success,
        error: r.error || null,
      });
    }

  } catch (err) {
    console.error("❌ Settlement Worker Error:", err.message);

    broadcast("settlement_worker_error", {
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
}

/* =========================================================
   SAFE INTERVAL LOOP (PREVENT OVERLAP BUGS)
========================================================= */
let running = false;

async function loop() {
  if (running) return; // prevents race conditions
  running = true;

  await processBatch();

  running = false;
}

/* =========================================================
   START WORKER LOOP (REAL-TIME MODE)
========================================================= */
setInterval(loop, 3000);

/* Run immediately on startup */
loop();