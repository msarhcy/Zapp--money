import { db } from "../db/index.js";
<<<<<<< HEAD
import { broadcast } from "../realtime/socket.server.js";
=======
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
import { MoneyEngine } from "../core/moneyEngine.js";

async function processPending(limit = 50) {
  const pending = await db.query(
    `SELECT transaction_id FROM settlement_queue
     WHERE status = 'PENDING' AND retry_count < 5
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

<<<<<<< HEAD
  const results = [];

  for (const row of pending.rows) {
    try {
      const result = await MoneyEngine.settleTransaction(row.transaction_id);
      results.push({ transactionId: row.transaction_id, ...result });
    } catch (error) {
      console.error("Worker settlement error:", {
        transactionId: row.transaction_id,
        error: error.message,
      });
      results.push({
        transactionId: row.transaction_id,
        success: false,
        error: error.message,
      });
    }
  }

  broadcast("settlement_batch_completed", {
    processed: results.length,
    results,
  });

  return results;
}

let running = false;

async function loop() {
  if (running) return;
  running = true;

=======
  for (const row of pending.rows) {
    try {
      await MoneyEngine.settleTransaction(row.transaction_id);
    } catch (error) {
      console.error("Worker settlement error:", { transactionId: row.transaction_id, error: error.message });
    }
  }
}

let running = false;
async function loop() {
  if (running) return;
  running = true;
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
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
