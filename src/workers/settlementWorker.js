import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { MoneyEngine } from "../core/moneyEngine.js";

async function recoverStuckProcessing() {
  await db.query(
    `UPDATE settlement_queue
     SET status = 'FAILED', last_error = 'PROCESSING_TIMEOUT', updated_at = NOW()
     WHERE status = 'PROCESSING' AND updated_at < NOW() - INTERVAL '2 minutes'`
  );
}

async function processPending(limit = 50) {
  await recoverStuckProcessing();

  const pending = await db.query(
    `SELECT transaction_id FROM settlement_queue
     WHERE status = 'PENDING' AND retry_count < 5
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

  const results = [];
  for (const row of pending.rows) {
    try {
      const result = await MoneyEngine.settleTransaction(row.transaction_id);
      results.push({ transactionId: row.transaction_id, ...result });
    } catch (error) {
      console.error("Worker settlement error:", { transactionId: row.transaction_id, error: error.message });
      results.push({ transactionId: row.transaction_id, success: false, error: error.message });
    }
  }

  broadcast("settlement_batch_completed", { processed: results.length, results });
  return results;
}

let running = false;
async function loop() {
  if (running) return;
  running = true;
  try {
    await processPending();
  } catch (error) {
    console.error("Worker loop error:", error.message);
  } finally {
    running = false;
  }
}

setInterval(loop, 3000);
loop();
