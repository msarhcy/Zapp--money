import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { createTransaction as createLedgerTransaction } from "../services/ledger.service.js";
import { debit, credit } from "../services/balance.service.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemGovernor } from "../governance/systemGovernor.js";

const STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SETTLED: "SETTLED",
  FAILED: "FAILED",
};

export async function createTransaction(data, idempotencyKey = null) {
  const gov = systemGovernor.canExecute({ amount: data.amount, risk: data.risk || 0, type: data.type || "transaction" });
  if (!gov.ok) throw new Error(`GOVERNANCE_BLOCK:${gov.reason}`);

  const tx = await createLedgerTransaction({ ...data, status: "pending" }, idempotencyKey);

  const settlement = await db.query(
    `INSERT INTO settlement_queue
     (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,0,NOW())
     ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
     RETURNING *`,
    [tx.id, data.from, data.to, data.amount, data.currency || "USD", STATUS.PENDING]
  );

  eventBus.emit(EVENT_TYPES.TRANSACTION_CREATED, {
    amount: data.amount,
    currency: data.currency || "USD",
    from: data.from,
    to: data.to,
    settlementId: settlement.rows[0]?.id || null,
  }, { transactionId: tx.id });

  eventBus.emit(EVENT_TYPES.SETTLEMENT_QUEUED, {
    settlementId: settlement.rows[0]?.id || null,
    status: STATUS.PENDING,
  }, { transactionId: tx.id });

  systemGovernor.registerExecution({ amount: data.amount, type: data.type || "transaction" });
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

    eventBus.emit(EVENT_TYPES.SETTLEMENT_PROCESSING, { settlementId: job.id, status: STATUS.PROCESSING }, { transactionId });

    await debit(job.from_account, Number(job.amount), job.currency, `settlement:${transactionId}`, client);
    await credit(job.to_account, Number(job.amount), job.currency, `settlement:${transactionId}`, client);

    await client.query(
      `UPDATE settlement_queue
       SET status = $1, processed_at = NOW(), last_error = NULL
       WHERE id = $2 AND status = $3`,
      [STATUS.SETTLED, job.id, STATUS.PROCESSING]
    );

    eventBus.emit(EVENT_TYPES.SETTLEMENT_COMPLETED, { settlementId: job.id, status: STATUS.SETTLED }, { transactionId });
    eventBus.emit(EVENT_TYPES.TRANSACTION_PROCESSED, { settlementId: job.id, status: STATUS.SETTLED }, { transactionId });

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
      eventBus.emit(EVENT_TYPES.SETTLEMENT_COMPLETED, {
        settlementId: null,
        status: STATUS.FAILED,
        error: error.message,
      }, { transactionId });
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
