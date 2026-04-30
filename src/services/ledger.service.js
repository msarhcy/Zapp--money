import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import crypto from "crypto";

function generateId(prefix = "txn") {
  return `${prefix}_${crypto.randomUUID()}`;
}

let idempotencyTableReady = false;
async function ensureIdempotencyTable(executor = db) {
  if (idempotencyTableReady) return;
  await executor.query(`
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  idempotencyTableReady = true;
}

function sanitize(data) {
  return {
    type: String(data.type || "").trim(),
    amount: Number(data.amount),
    currency: (data.currency || "USD").toUpperCase(),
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

export async function createTransaction(data, idempotencyKey = null, executor = db) {
  const clean = sanitize(data);

  if (idempotencyKey) {
    await ensureIdempotencyTable(executor);
    const prior = await executor.query(
      `SELECT l.* FROM idempotency_keys i JOIN ledger l ON l.id = i.transaction_id WHERE i.key = $1 LIMIT 1`,
      [idempotencyKey]
    );
    if (prior.rows.length) {
      broadcast("transaction.cached", prior.rows[0]);
      return { ...prior.rows[0], cached: true };
    }
  }

  validate(clean);

  const result = await executor.query(
    `INSERT INTO ledger (
      id, type, amount, currency, from_account, to_account, status, risk_score, created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
    RETURNING *`,
    [generateId(), clean.type, clean.amount, clean.currency, clean.from, clean.to, clean.status, clean.risk]
  );

  const transaction = result.rows[0];

  if (idempotencyKey) {
    await ensureIdempotencyTable(executor);
    await executor.query(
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

  if (transaction.risk_score > 0.7) {
    broadcast("fraud.alert", {
      transactionId: transaction.id,
      risk: transaction.risk_score,
      level: "HIGH",
    });
  }

  return transaction;
}
