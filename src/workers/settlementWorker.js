import { db } from "../db/index.js";
import { MoneyEngine } from "../core/moneyEngine.js";

async function processPending(limit = 50) {
  const pending = await db.query(
    `SELECT transaction_id FROM settlement_queue
     WHERE status = 'PENDING' AND retry_count < 5
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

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
