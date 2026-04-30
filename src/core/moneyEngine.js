import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { createTransaction as createLedgerTransaction } from "../services/ledger.service.js";
import { debit, credit } from "../services/balance.service.js";

const STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SETTLED: "SETTLED",
  FAILED: "FAILED",
};

async function ensureEventTable(executor = db) {
  await executor.query(`
    CREATE TABLE IF NOT EXISTS transaction_events (
      id BIGSERIAL PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      payload JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

async function logEvent(executor, transactionId, eventType, payload = {}) {
  await ensureEventTable(executor);
  await executor.query(
    `INSERT INTO transaction_events (transaction_id, event_type, payload) VALUES ($1,$2,$3)`,
    [transactionId, eventType, JSON.stringify(payload)]
  );
}

export async function createTransaction(data, idempotencyKey = null) {
  const tx = await createLedgerTransaction({ ...data, status: "pending" }, idempotencyKey);

  const settlement = await db.query(
    `INSERT INTO settlement_queue
     (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,0,NOW())
     ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
     RETURNING *`,
    [tx.id, data.from, data.to, data.amount, data.currency || "USD", STATUS.PENDING]
  );

  await logEvent(db, tx.id, "CREATED", {
    amount: data.amount,
    currency: data.currency || "USD",
    from: data.from,
    to: data.to,
  });

  return { transaction: tx, settlement: settlement.rows[0] };
}

export async function settleTransaction(transactionId) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const lock = await client.query(
      `SELECT * FROM settlement_queue WHERE transaction_id = $1 FOR UPDATE`,
      [transactionId]
    );
    if (!lock.rows.length) throw new Error("SETTLEMENT_NOT_FOUND");

    const job = lock.rows[0];
    if (job.status !== STATUS.PENDING) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status, id: job.id };
    }

    const processingUpdate = await client.query(
      `UPDATE settlement_queue
       SET status = $1
       WHERE id = $2 AND status = $3`,
      [STATUS.PROCESSING, job.id, STATUS.PENDING]
    );

    if (processingUpdate.rowCount === 0) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status, id: job.id };
    }

    await logEvent(client, transactionId, "PROCESSING", { settlementId: job.id });

    await debit(job.from_account, Number(job.amount), job.currency, `settlement:${transactionId}`, client);
    await credit(job.to_account, Number(job.amount), job.currency, `settlement:${transactionId}`, client);

    await client.query(
      `UPDATE settlement_queue
       SET status = $1, processed_at = NOW(), last_error = NULL
       WHERE id = $2 AND status = $3`,
      [STATUS.SETTLED, job.id, STATUS.PROCESSING]
    );

    await logEvent(client, transactionId, "SETTLED", { settlementId: job.id });

    await client.query("COMMIT");

    broadcast("settlement_completed", { transactionId, settlementId: job.id, status: STATUS.SETTLED });
    return { success: true, status: STATUS.SETTLED, id: job.id };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
      await client.query(
        `UPDATE settlement_queue
         SET status = $1, retry_count = retry_count + 1, last_error = $2
         WHERE transaction_id = $3 AND status = $4`,
        [STATUS.FAILED, error.message, transactionId, STATUS.PROCESSING]
      );
      await logEvent(client, transactionId, "FAILED", { error: error.message });
    } catch (nestedError) {
      console.error("Settlement failure update error:", nestedError.message);
    }

    console.error("Settlement failed:", { transactionId, error: error.message });
    return { success: false, status: STATUS.FAILED, error: error.message };
  } finally {
    client.release();
  }
}

export const MoneyEngine = { createTransaction, settleTransaction, STATUS };
