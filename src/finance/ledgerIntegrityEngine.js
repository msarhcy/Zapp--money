import { db } from "../db/index.js";

export async function verifyLedgerIntegrity(executor = db) {
  const anomalies = [];
  const mismatch = await executor.query(`
    SELECT transaction_id,
      SUM(CASE WHEN entry_type='DEBIT' THEN amount ELSE 0 END) AS debits,
      SUM(CASE WHEN entry_type='CREDIT' THEN amount ELSE 0 END) AS credits
    FROM ledger_entries GROUP BY transaction_id
    HAVING SUM(CASE WHEN entry_type='DEBIT' THEN amount ELSE 0 END) <> SUM(CASE WHEN entry_type='CREDIT' THEN amount ELSE 0 END)`);
  for (const row of mismatch.rows) anomalies.push({ type: "DOUBLE_ENTRY_MISMATCH", transactionId: row.transaction_id });

  const negative = await executor.query(`SELECT user_id,currency,SUM(CASE WHEN entry_type='CREDIT' THEN amount ELSE -amount END) bal FROM ledger_entries GROUP BY user_id,currency HAVING SUM(CASE WHEN entry_type='CREDIT' THEN amount ELSE -amount END) < 0`);
  for (const row of negative.rows) anomalies.push({ type: "NEGATIVE_BALANCE_DRIFT", userId: row.user_id, currency: row.currency });

  const severity = anomalies.length > 20 ? "CRITICAL" : anomalies.length > 5 ? "HIGH" : anomalies.length > 0 ? "MEDIUM" : "LOW";
  return { valid: anomalies.length === 0, anomalies, severity };
}
