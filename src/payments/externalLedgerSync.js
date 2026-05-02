import { db } from "../db/index.js";

export async function verifyExternalInternalConsistency(internalTxId, provider, executor = db) {
  const ext = await executor.query(`SELECT * FROM external_transactions WHERE internal_tx_id=$1 AND provider=$2 LIMIT 1`, [internalTxId, provider]);
  const st = await executor.query(`SELECT * FROM settlement_queue WHERE transaction_id=$1 LIMIT 1`, [internalTxId]);
  const external = ext.rows[0]; const settlement = st.rows[0];
  if (!external || !settlement) return { ok: false, reason: "MISSING_RECORD" };
  if (external.status === "CONFIRMED" && settlement.status !== "SETTLED") return { ok: false, reason: "MISMATCH_CONFIRMED_NOT_SETTLED" };
  return { ok: true };
}
