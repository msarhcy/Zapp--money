import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import { createTransaction as createLedgerTransaction } from "../services/ledger.service.js";
import * as LedgerEngine from "./ledgerEngine.js";

const STATUS = { PENDING: "PENDING", PROCESSING: "PROCESSING", SETTLED: "SETTLED", FAILED: "FAILED" };

async function ensureEventTable(executor) {
  await executor.query(`CREATE TABLE IF NOT EXISTS transaction_events (
    id BIGSERIAL PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT NOW()
  )`);
}
async function logEvent(executor, transactionId, eventType, payload = {}) {
  await ensureEventTable(executor);
  await executor.query(`INSERT INTO transaction_events (transaction_id, event_type, payload) VALUES ($1,$2,$3)`, [transactionId, eventType, JSON.stringify(payload)]);
}

function sortIds(a, b) {
  return [a, b].sort((x, y) => String(x).localeCompare(String(y)));
}

async function lockUsers(client, fromUser, toUser) {
  const [first, second] = sortIds(fromUser, toUser);
  await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [String(first)]);
  if (second !== first) {
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [String(second)]);
  }
}

export async function createTransaction(data, idempotencyKey = null) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const tx = await createLedgerTransaction({ ...data, status: "pending" }, idempotencyKey, client);
    const settlement = await client.query(
      `INSERT INTO settlement_queue (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,0,NOW(),NOW())
       ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
       RETURNING *`,
      [tx.id, data.from, data.to, data.amount, data.currency || "ZAR", STATUS.PENDING]
    );
    await logEvent(client, tx.id, "CREATED", { amount: data.amount, currency: data.currency || "ZAR", from: data.from, to: data.to });
    await client.query("COMMIT");
    return { transaction: tx, settlement: settlement.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function settleOnce(transactionId) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const lock = await client.query(`SELECT * FROM settlement_queue WHERE transaction_id = $1 FOR UPDATE`, [transactionId]);
    if (!lock.rows.length) throw new Error("SETTLEMENT_NOT_FOUND");
    const job = lock.rows[0];
    if (job.status !== STATUS.PENDING) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status, id: job.id };
    }

    const processingUpdate = await client.query(
      `UPDATE settlement_queue SET status = $1, updated_at = NOW() WHERE id = $2 AND status = $3`,
      [STATUS.PROCESSING, job.id, STATUS.PENDING]
    );
    if (processingUpdate.rowCount === 0) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status, id: job.id };
    }

    await logEvent(client, transactionId, "PROCESSING", { settlementId: job.id });
    await lockUsers(client, job.from_account, job.to_account);

    if (!job.from_account || !job.to_account || Number(job.amount) <= 0) {
      throw new Error("INVALID_SETTLEMENT_REQUEST");
    }

    const fromBalanceCents = await LedgerEngine.getBalance(job.from_account, job.currency, client);
    const amountCents = Math.round(Number(job.amount) * 100);
    if (fromBalanceCents < amountCents) throw new Error("INSUFFICIENT_FUNDS");

    await LedgerEngine.debit(job.from_account, Number(job.amount), transactionId, job.currency, client);
    await LedgerEngine.credit(job.to_account, Number(job.amount), transactionId, job.currency, client);
    await LedgerEngine.assertDoubleEntry(transactionId, client);

    await client.query(
      `UPDATE settlement_queue SET status = $1, processed_at = NOW(), updated_at = NOW(), last_error = NULL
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
        `UPDATE settlement_queue SET status = $1, retry_count = retry_count + 1, updated_at = NOW(), last_error = $2
         WHERE transaction_id = $3 AND status = $4`,
        [STATUS.FAILED, error.message, transactionId, STATUS.PROCESSING]
      );
      await logEvent(client, transactionId, "FAILED", { error: error.message });
    } catch (nestedError) {
      console.error("Settlement failure update error:", nestedError.message);
    }
    if (error.code === "40P01") throw error;
    return { success: false, status: STATUS.FAILED, error: error.message };
  } finally {
    client.release();
  }
}

export async function settleTransaction(transactionId, maxRetries = 2) {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      return await settleOnce(transactionId);
    } catch (error) {
      if (error.code !== "40P01" || attempt === maxRetries) {
        console.error("Settlement failed:", { transactionId, error: error.message });
        return { success: false, status: STATUS.FAILED, error: error.message };
      }
      await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
      attempt += 1;
    }
  }
}

export const MoneyEngine = { createTransaction, settleTransaction, STATUS };
