import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";
import crypto from "crypto";

/* =========================================================
   ID GENERATOR (FINTECH SAFE + TRACEABLE)
========================================================= */
function generateId(prefix = "txn") {
  return `${prefix}_${crypto.randomUUID()}`;
}

/* =========================================================
   IDEMPOTENCY STORE (PROD → REDIS / DB)
========================================================= */
const idempotencyCache = new Map();

/* =========================================================
   SANITIZATION LAYER
========================================================= */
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

/* =========================================================
   VALIDATION ENGINE
========================================================= */
function validate(tx) {
  if (!tx.type) throw new Error("MISSING_TRANSACTION_TYPE");
  if (!tx.amount || tx.amount <= 0) throw new Error("INVALID_AMOUNT");
  if (tx.amount > 10000000) throw new Error("AMOUNT_LIMIT_EXCEEDED");
  return true;
}

/* =========================================================
   CREATE TRANSACTION (LEDGER CORE v6 - REAL TIME)
========================================================= */
export async function createTransaction(data, idempotencyKey = null) {
  const clean = sanitize(data);

  /* -----------------------------
     IDEMPOTENCY CHECK
  ------------------------------ */
  if (idempotencyKey && idempotencyCache.has(idempotencyKey)) {
    const cached = idempotencyCache.get(idempotencyKey);

    // 🔥 REAL-TIME EMIT (CACHED RESPONSE)
    broadcast("transaction.cached", cached);

    return {
      ...cached,
      cached: true,
    };
  }

  /* -----------------------------
     VALIDATION
  ------------------------------ */
  validate(clean);

  /* -----------------------------
     CREATE LEDGER ENTRY
  ------------------------------ */
  const result = await db.query(
    `
    INSERT INTO ledger (
      id,
      type,
      amount,
      currency,
      from_account,
      to_account,
      status,
      risk_score,
      created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
    RETURNING *
    `,
    [
      generateId(),
      clean.type,
      clean.amount,
      clean.currency,
      clean.from,
      clean.to,
      clean.status,
      clean.risk,
    ]
  );

  const transaction = result.rows[0];

  /* =========================================================
     🚀 REAL-TIME EVENT STREAM (THIS IS YOUR STRIPE RADAR CORE)
  ========================================================= */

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

  /* -----------------------------
     FRAUD SIGNAL EVENT
  ------------------------------ */
  if (transaction.risk_score > 0.7) {
    broadcast("fraud.alert", {
      transactionId: transaction.id,
      risk: transaction.risk_score,
      level: "HIGH",
    });
  }

  /* -----------------------------
     IDEMPOTENCY STORE
  ------------------------------ */
  if (idempotencyKey) {
    idempotencyCache.set(idempotencyKey, transaction);
  }

  return transaction;
}