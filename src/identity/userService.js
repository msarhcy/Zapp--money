import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";

export async function ensureUserSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS users_identity (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    kyc_level INT NOT NULL DEFAULT 0,
    password_hash TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

export async function createUser({ id, email, phone = null, kycLevel = 0, passwordHash = null }, executor = db) {
  await ensureUserSchema(executor);
  const r = await executor.query(`INSERT INTO users_identity (id,email,phone,kyc_level,password_hash) VALUES ($1,$2,$3,$4,$5) RETURNING *`, [id, email, phone, kycLevel, passwordHash]);
  eventBus.emit("USER_CREATED", { userId: id, email });
  return r.rows[0];
}

export async function suspendUser(userId, executor = db) {
  await ensureUserSchema(executor);
  await executor.query(`UPDATE users_identity SET status='SUSPENDED' WHERE id=$1`, [userId]);
}

export async function getUser(userId, executor = db) {
  await ensureUserSchema(executor);
  const r = await executor.query(`SELECT * FROM users_identity WHERE id=$1`, [userId]);
  return r.rows[0] || null;
}

export async function getUserByEmail(email, executor = db) {
  await ensureUserSchema(executor);
  const r = await executor.query(`SELECT * FROM users_identity WHERE email=$1`, [email]);
  return r.rows[0] || null;
}
