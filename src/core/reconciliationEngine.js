import { db } from "../db/index.js";

function normalizeNumber(value) {
  return Number(value || 0);
}

export async function runReconciliation() {
  const issues = [];

  // A) Double-entry integrity check
  const unbalanced = await db.query(
    `SELECT
       transaction_id,
       COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END),0) AS debits,
       COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE 0 END),0) AS credits
     FROM ledger_entries
     GROUP BY transaction_id
     HAVING COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END),0)
          <> COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount ELSE 0 END),0)`
  );

  for (const row of unbalanced.rows) {
    issues.push({
      type: "UNBALANCED_LEDGER",
      transactionId: row.transaction_id,
    });
  }

  // B) Missing ledger entries
  const missingLedgerEntries = await db.query(
    `SELECT l.id AS transaction_id
     FROM ledger l
     LEFT JOIN ledger_entries le ON le.transaction_id = l.id
     WHERE le.transaction_id IS NULL`
  );

  for (const row of missingLedgerEntries.rows) {
    issues.push({
      type: "MISSING_LEDGER_ENTRY",
      transactionId: row.transaction_id,
    });
  }

  // C) Account drift detection (accounts.balance vs derived ledger balance)
  const accountDrift = await db.query(
    `SELECT
       a.user_id,
       a.balance AS account_balance,
       COALESCE(SUM(CASE WHEN le.entry_type = 'CREDIT' THEN le.amount ELSE -le.amount END),0) AS ledger_balance_cents
     FROM accounts a
     LEFT JOIN ledger_entries le ON le.user_id = a.user_id
     GROUP BY a.user_id, a.balance`
  );

  for (const row of accountDrift.rows) {
    const accountBalanceCents = Math.round(normalizeNumber(row.account_balance) * 100);
    const ledgerBalanceCents = normalizeNumber(row.ledger_balance_cents);

    if (accountBalanceCents !== ledgerBalanceCents) {
      issues.push({
        type: "ACCOUNT_LEDGER_MISMATCH",
        userId: row.user_id,
        accountBalance: normalizeNumber(row.account_balance),
        ledgerBalance: ledgerBalanceCents / 100,
      });
    }
  }

  return {
    status: issues.length === 0 ? "CLEAN" : "ISSUES_DETECTED",
    totalIssues: issues.length,
    issues,
    checkedAt: new Date().toISOString(),
  };
}

export async function reconcileNow() {
  const report = await runReconciliation();
  if (report.status === "CLEAN") {
    console.log("✅ Reconciliation CLEAN", report);
  } else {
    console.warn("⚠️ Reconciliation ISSUES_DETECTED", report);
  }
  return report;
}
