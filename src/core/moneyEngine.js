import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { createTransaction as createLedgerTransaction } from "../services/ledger.service.js";
import { hold, debit, credit } from "../services/balance.service.js";

const STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SETTLED: "SETTLED",
  FAILED: "FAILED",
};

export async function createTransaction(data, idempotencyKey = null) {
  const tx = await createLedgerTransaction(
    { ...data, status: "succeeded" },
    idempotencyKey
  );

  const settlement = await db.query(
    `INSERT INTO settlement_queue
     (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,0,NOW())
     ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
     RETURNING *`,
    [tx.id, data.from, data.to, data.amount, data.currency || "USD", STATUS.PENDING]
  );

  return { transaction: tx, settlement: settlement.rows[0] };
}

export async function settleTransaction(transactionId) {
  const lookup = await db.query(
    `SELECT * FROM settlement_queue WHERE transaction_id = $1 LIMIT 1`,
    [transactionId]
  );

  if (!lookup.rows.length) throw new Error("SETTLEMENT_NOT_FOUND");

  const job = lookup.rows[0];
  if (job.status === STATUS.SETTLED) return { success: true, status: STATUS.SETTLED, id: job.id };

  await db.query(
    `UPDATE settlement_queue
     SET status = $1
     WHERE id = $2 AND status IN ($3, $4)`,
    [STATUS.PROCESSING, job.id, STATUS.PENDING, STATUS.FAILED]
  );

  try {
    await hold(job.from_account, Number(job.amount), job.currency);
    await debit(job.from_account, Number(job.amount), job.currency, `settlement:${transactionId}`);
    await credit(job.to_account, Number(job.amount), job.currency, `settlement:${transactionId}`);

    await db.query(
      `UPDATE settlement_queue
       SET status = $1, processed_at = NOW()
       WHERE id = $2`,
      [STATUS.SETTLED, job.id]
    );

    broadcast("settlement_completed", { transactionId, settlementId: job.id, status: STATUS.SETTLED });

    return { success: true, status: STATUS.SETTLED, id: job.id };
  } catch (error) {
    await db.query(
      `UPDATE settlement_queue
       SET status = $1, retry_count = retry_count + 1, last_error = $2
       WHERE id = $3`,
      [STATUS.FAILED, error.message, job.id]
    );
    return { success: false, status: STATUS.FAILED, error: error.message, id: job.id };
  }
}

export const MoneyEngine = {
  createTransaction,
  settleTransaction,
  STATUS,
};
