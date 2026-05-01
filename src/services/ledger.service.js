import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import crypto from "crypto";

function generateId(prefix = "txn") {
  return `${prefix}_${crypto.randomUUID()}`;
}

let idempotencyTableReady = false;
<<<<<<< HEAD
async function ensureIdempotencyTable() {
  if (idempotencyTableReady) return;
  await db.query(`
=======
async function ensureIdempotencyTable(executor = db) {
  if (idempotencyTableReady) return;
  await executor.query(`
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  idempotencyTableReady = true;
}
<<<<<<< HEAD
=======

let ledgerEntriesTableReady = false;
async function ensureLedgerEntriesTable(executor = db) {
  if (ledgerEntriesTableReady) return;
  await executor.query(`
    CREATE TABLE IF NOT EXISTS ledger_entries (
      id UUID PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      entry_type TEXT NOT NULL CHECK (entry_type IN ('DEBIT','CREDIT')),
      amount BIGINT NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL DEFAULT 'ZAR',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  ledgerEntriesTableReady = true;
}
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb

function sanitize(data) {
  return {
    type: String(data.type || "").trim(),
    amount: Number(data.amount),
    currency: (data.currency || "ZAR").toUpperCase(),
    from: data.from ? String(data.from) : null,
    to: data.to ? String(data.to) : null,
    status: data.status || "pending",
    risk: Number(data.risk || 0),
  };
}

function validate(tx) {
  if (!tx.type) throw new Error("MISSING_TRANSACTION_TYPE");
  if (!tx.amount || tx.amount <= 0) throw new Error("INVALID_AMOUNT");
  if (tx.amount > 10000000) throw new Error("AMOUNT_LIMIT_EXCEEDED");
  return true;
}

<<<<<<< HEAD
export async function createTransaction(data, idempotencyKey = null) {
  const clean = sanitize(data);

  if (idempotencyKey) {
    await ensureIdempotencyTable();
    const prior = await db.query(
=======
function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

export async function createTransaction(data, idempotencyKey = null, executor = db) {
  const clean = sanitize(data);

  if (idempotencyKey) {
    await ensureIdempotencyTable(executor);
    const prior = await executor.query(
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
      `SELECT l.* FROM idempotency_keys i JOIN ledger l ON l.id = i.transaction_id WHERE i.key = $1 LIMIT 1`,
      [idempotencyKey]
    );
    if (prior.rows.length) {
      broadcast("transaction.cached", prior.rows[0]);
      return { ...prior.rows[0], cached: true };
    }
  }

  validate(clean);

<<<<<<< HEAD
  const result = await db.query(
    `
    INSERT INTO ledger (
      id, type, amount, currency, from_account, to_account, status, risk_score, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
    RETURNING *
    `,
=======
  const result = await executor.query(
    `INSERT INTO ledger (
      id, type, amount, currency, from_account, to_account, status, risk_score, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
    RETURNING *`,
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
    [generateId(), clean.type, clean.amount, clean.currency, clean.from, clean.to, clean.status, clean.risk]
  );

  const transaction = result.rows[0];

  if (idempotencyKey) {
<<<<<<< HEAD
    await ensureIdempotencyTable();
    await db.query(
=======
    await ensureIdempotencyTable(executor);
    await executor.query(
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
      `INSERT INTO idempotency_keys (key, transaction_id) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING`,
      [idempotencyKey, transaction.id]
    );
  }

  broadcast("transaction.created", {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    currency: transaction.currency,
    from: transaction.from_account,
    to: transaction.to_account,
    status: transaction.status,
    risk: transaction.risk_score,
    timestamp: transaction.created_at,
  });

<<<<<<< HEAD
  if (transaction.risk_score > 0.7) {
    broadcast("fraud.alert", {
      transactionId: transaction.id,
      risk: transaction.risk_score,
      level: "HIGH",
    });
  }

  return transaction;
}
=======
  return transaction;
}

export async function debit(userId, amount, transactionId, currency = "ZAR", executor = db) {
  const cents = toCents(amount);
  if (cents <= 0) throw new Error("INVALID_AMOUNT");
  await ensureLedgerEntriesTable(executor);
  await executor.query(
    `INSERT INTO ledger_entries (id, transaction_id, user_id, entry_type, amount, currency)
     VALUES ($1,$2,$3,'DEBIT',$4,$5)`,
    [crypto.randomUUID(), transactionId, userId, cents, currency]
  );
}

export async function credit(userId, amount, transactionId, currency = "ZAR", executor = db) {
  const cents = toCents(amount);
  if (cents <= 0) throw new Error("INVALID_AMOUNT");
  await ensureLedgerEntriesTable(executor);
  await executor.query(
    `INSERT INTO ledger_entries (id, transaction_id, user_id, entry_type, amount, currency)
     VALUES ($1,$2,$3,'CREDIT',$4,$5)`,
    [crypto.randomUUID(), transactionId, userId, cents, currency]
  );
}

export async function getBalance(userId, currency = "ZAR", executor = db) {
  await ensureLedgerEntriesTable(executor);
  const result = await executor.query(
    `SELECT COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE -amount END),0) AS balance_cents
     FROM ledger_entries
     WHERE user_id = $1 AND currency = $2`,
    [userId, currency]
  );
  return Number(result.rows[0]?.balance_cents || 0);
}

export async function assertDoubleEntry(transactionId, executor = db) {
  await ensureLedgerEntriesTable(executor);
  const result = await executor.query(
    `SELECT
       COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END),0) AS debits,
       COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE 0 END),0) AS credits
     FROM ledger_entries
     WHERE transaction_id = $1`,
    [transactionId]
  );
  if (Number(result.rows[0]?.debits || 0) !== Number(result.rows[0]?.credits || 0)) {
    throw new Error("DOUBLE_ENTRY_MISMATCH");
  }
}
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
