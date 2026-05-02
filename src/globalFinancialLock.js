import { db } from "./db/index.js";

export async function withTransactionLock(transactionId, fn, timeoutMs = 5000) {
  const lockKey = Math.abs(hashCode(`settlement:${transactionId}`));
  const client = await db.connect();
  try {
    const got = await client.query("SELECT pg_try_advisory_lock($1) AS ok", [lockKey]);
    if (!got.rows[0]?.ok) throw new Error("LOCK_UNAVAILABLE");
    const timer = setTimeout(() => client.query("SELECT pg_advisory_unlock($1)", [lockKey]).catch(() => {}), timeoutMs);
    try { return await fn(client); } finally { clearTimeout(timer); await client.query("SELECT pg_advisory_unlock($1)", [lockKey]); }
  } finally { client.release(); }
}

function hashCode(str) { let h = 0; for (let i=0;i<str.length;i++) h=((h<<5)-h)+str.charCodeAt(i)|0; return h; }
