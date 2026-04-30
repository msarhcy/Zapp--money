import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { MoneyEngine } from "../core/moneyEngine.js";

async function processPending(limit = 50) {
  const pending = await db.query(
    `SELECT transaction_id FROM settlement_queue
     WHERE status IN ('PENDING','FAILED') AND retry_count < 5
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

  const results = [];
  for (const row of pending.rows) {
    const result = await MoneyEngine.settleTransaction(row.transaction_id);
    results.push({ transactionId: row.transaction_id, ...result });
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
  } finally {
    running = false;
  }
}

setInterval(loop, 3000);
loop();
