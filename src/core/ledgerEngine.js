import crypto from "crypto";
import { db } from "../db/index.js";

const ENTRY = {
  DEBIT: "DEBIT",
  CREDIT: "CREDIT",
};

async function ensureLedgerTable(executor = db) {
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
}

function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

export async function debit(userId, amount, transactionId, currency = "ZAR", executor = db) {
  const cents = toCents(amount);
  if (cents <= 0) throw new Error("INVALID_AMOUNT");
  await ensureLedgerTable(executor);
  await executor.query(
    `INSERT INTO ledger_entries (id, transaction_id, user_id, entry_type, amount, currency)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [crypto.randomUUID(), transactionId, userId, ENTRY.DEBIT, cents, currency]
  );
}

export async function credit(userId, amount, transactionId, currency = "ZAR", executor = db) {
  const cents = toCents(amount);
  if (cents <= 0) throw new Error("INVALID_AMOUNT");
  await ensureLedgerTable(executor);
  await executor.query(
    `INSERT INTO ledger_entries (id, transaction_id, user_id, entry_type, amount, currency)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [crypto.randomUUID(), transactionId, userId, ENTRY.CREDIT, cents, currency]
  );
}

export async function getBalance(userId, currency = "ZAR", executor = db) {
  await ensureLedgerTable(executor);
  const result = await executor.query(
    `SELECT COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE -amount END),0) AS balance_cents
     FROM ledger_entries
     WHERE user_id = $1 AND currency = $2`,
    [userId, currency]
  );
  return Number(result.rows[0]?.balance_cents || 0);
}

export async function assertDoubleEntry(transactionId, executor = db) {
  const result = await executor.query(
    `SELECT
       COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END),0) AS debits,
       COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE 0 END),0) AS credits
     FROM ledger_entries
     WHERE transaction_id = $1`,
    [transactionId]
  );
  const debits = Number(result.rows[0]?.debits || 0);
  const credits = Number(result.rows[0]?.credits || 0);
  if (debits !== credits) throw new Error("DOUBLE_ENTRY_MISMATCH");
  return { debits, credits };
}

export async function reconcileGlobal(executor = db) {
  const result = await executor.query(
    `SELECT
       COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END),0) AS debits,
       COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE 0 END),0) AS credits
     FROM ledger_entries`
  );
  return result.rows[0];
}
