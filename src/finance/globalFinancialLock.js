import { db } from "../db/index.js";

function keyToBigInt(key) {
  let h = 0n;
  for (const c of String(key)) h = (h * 31n + BigInt(c.charCodeAt(0))) % 2147483647n;
  return h;
}

export async function withFinancialLock(lockKey, fn, client = null) {
  const executor = client || await db.connect();
  const owns = !client;
  try {
    await executor.query("SELECT pg_advisory_xact_lock($1)", [Number(keyToBigInt(lockKey))]);
    return await fn(executor);
  } finally {
    if (owns) executor.release();
  }
}
