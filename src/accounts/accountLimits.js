import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";

export async function ensureLimitSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS account_limits (
    account_id TEXT PRIMARY KEY,
    daily_limit NUMERIC NOT NULL DEFAULT 10000,
    per_tx_limit NUMERIC NOT NULL DEFAULT 1000,
    velocity_limit INT NOT NULL DEFAULT 20
  )`);
}

export async function setAccountLimits(accountId, limits, executor = db) {
  await ensureLimitSchema(executor);
  await executor.query(`INSERT INTO account_limits (account_id,daily_limit,per_tx_limit,velocity_limit) VALUES ($1,$2,$3,$4)
  ON CONFLICT (account_id) DO UPDATE SET daily_limit=$2, per_tx_limit=$3, velocity_limit=$4`, [accountId, limits.dailyLimit, limits.perTxLimit, limits.velocityLimit]);
}

export async function assertWithinLimits(accountId, amount, executor = db) {
  await ensureLimitSchema(executor);
  const r = await executor.query(`SELECT * FROM account_limits WHERE account_id=$1`, [accountId]);
  const lim = r.rows[0] || { daily_limit: 10000, per_tx_limit: 1000, velocity_limit: 20 };
  if (Number(amount) > Number(lim.per_tx_limit)) {
    eventBus.emit("ACCOUNT_LIMIT_EXCEEDED", { accountId, amount, kind: "PER_TX" });
    throw new Error("LIMIT_EXCEEDED_PER_TX");
  }
}
