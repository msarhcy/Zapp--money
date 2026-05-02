import { db } from "../db/index.js";
import crypto from "crypto";

/* =========================================================
   UTIL
========================================================= */
function generateId(prefix = "txn") {
  return `${prefix}_${crypto.randomUUID()}`;
}

function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

/* =========================================================
   TABLE INIT FLAGS
========================================================= */
let idempotencyReady = false;
let ledgerReady = false;

/* =========================================================
   TABLES
========================================================= */
async function ensureIdempotencyTable(executor = db) {
  if (idempotencyReady) return;

  await executor.query(`
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  idempotencyReady = true;
}

async function ensureLedgerEntriesTable(executor = db) {
  if (ledgerReady) return;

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

  ledgerReady = true;
}

/* =========================================================
   SANITIZE + VALIDATE
========================================================= */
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
  if (tx.amount > 10_000_000) throw new Error("AMOUNT_LIMIT_EXCEEDED");
}

/* =========================================================
   CREATE TRANSACTION (TRUTH LAYER ONLY)
========================================================= */
export async function createTransaction(data, idempotencyKey = null, executor = db) {
  const clean = sanitize(data);

  await ensureLedgerEntriesTable(executor);
  await ensureIdempotencyTable(executor);

  validate(clean);

  /* -------------------------
     IDEMPOTENCY CHECK
  -------------------------- */
  if (idempotencyKey) {
    const prior = await executor.query(
      `SELECT transaction_id FROM idempotency_keys WHERE key = $1 LIMIT 1`,
      [idempotencyKey]
    );

    if (prior.rows.length) {
      return {
        transactionId: prior.rows[0].transaction_id,
        cached: true,
      };
    }
  }

  /* -------------------------
     CREATE TRANSACTION ID
  -------------------------- */
  const transactionId = generateId();

  /* -------------------------
     WRITE LEDGER (NO BUSINESS LOGIC)
  -------------------------- */
  await executor.query(
    `INSERT INTO ledger (
      id, type, amount, currency, from_account, to_account, status, risk_score, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
    [
      transactionId,
      clean.type,
      clean.amount,
      clean.currency,
      clean.from,
      clean.to,
      clean.status,
      clean.risk,
    ]
  );

  /* -------------------------
     SAVE IDEMPOTENCY KEY
  -------------------------- */
  if (idempotencyKey) {
    await executor.query(
      `INSERT INTO idempotency_keys (key, transaction_id)
       VALUES ($1,$2)
       ON CONFLICT (key) DO NOTHING`,
      [idempotencyKey, transactionId]
    );
  }

  return {
    id: transactionId,
    ...clean,
  };
}

/* =========================================================
   DOUBLE ENTRY SYSTEM (REAL MONEY TRUTH)
========================================================= */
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

/* =========================================================
   BALANCE ENGINE (SOURCE OF TRUTH)
========================================================= */
export async function getBalance(userId, currency = "ZAR", executor = db) {
  await ensureLedgerEntriesTable(executor);

  const result = await executor.query(
    `SELECT COALESCE(SUM(
        CASE WHEN entry_type = 'CREDIT' THEN amount ELSE -amount END
     ),0) AS balance_cents
     FROM ledger_entries
     WHERE user_id = $1 AND currency = $2`,
    [userId, currency]
  );

  return Number(result.rows[0]?.balance_cents || 0);
}

/* =========================================================
   DOUBLE ENTRY VALIDATION
========================================================= */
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

  if (Number(result.rows[0].debits) !== Number(result.rows[0].credits)) {
    throw new Error("DOUBLE_ENTRY_MISMATCH");
  }
}
