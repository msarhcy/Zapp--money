import crypto from "crypto";
import { db } from "../db/index.js";

export async function ensureSessionSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS identity_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
}

export async function createSession(userId, ttlHours = 24, executor = db) {
  await ensureSessionSchema(executor);
  const id = crypto.randomUUID();
  const refresh = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ttlHours * 3600000);
  await executor.query(`INSERT INTO identity_sessions (id,user_id,refresh_token,expires_at) VALUES ($1,$2,$3,$4)`, [id, userId, refresh, expiresAt.toISOString()]);
  return { id, refreshToken: refresh, expiresAt };
}
