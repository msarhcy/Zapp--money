import crypto from "crypto";
import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";

export async function ensureAccountSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS accounts_identity (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

export async function createAccount({ ownerUserId, type = "PERSONAL", currency = "USD" }, executor = db) {
  await ensureAccountSchema(executor);
  const id = `acc_${crypto.randomUUID()}`;
  const r = await executor.query(`INSERT INTO accounts_identity (id,owner_user_id,type,currency) VALUES ($1,$2,$3,$4) RETURNING *`, [id, ownerUserId, type, currency]);
  eventBus.emit("ACCOUNT_CREATED", { accountId: id, ownerUserId, type, currency });
  return r.rows[0];
}

export async function getAccountsForUser(userId, executor = db) {
  await ensureAccountSchema(executor);
  const r = await executor.query(`SELECT * FROM accounts_identity WHERE owner_user_id=$1`, [userId]);
  return r.rows;
}

export async function getAccount(accountId, executor = db) {
  await ensureAccountSchema(executor);
  const r = await executor.query(`SELECT * FROM accounts_identity WHERE id=$1`, [accountId]);
  return r.rows[0] || null;
}

export async function freezeAccount(accountId, executor = db) {
  await ensureAccountSchema(executor);
  await executor.query(`UPDATE accounts_identity SET status='FROZEN' WHERE id=$1`, [accountId]);
  eventBus.emit("ACCOUNT_FROZEN", { accountId });
}
