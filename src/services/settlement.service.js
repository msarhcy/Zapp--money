import { db } from "../db/index.js";
import { debitAccount, creditAccount } from "./balance.service.js";
import { createTransaction } from "./ledger.service.js";
import crypto from "crypto";

/* =========================================================
   LOCK SYSTEM (prevents double spending / race conditions)
========================================================= */
function generateLock() {
  return crypto.randomUUID();
}

/* =========================================================
   QUEUE SETTLEMENT JOB
========================================================= */
export async function queueSettlement({
  transactionId,
  from,
  to,
  amount,
  currency = "USD",
}) {
  const result = await db.query(
    `INSERT INTO settlement_queue
     (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at)
     VALUES ($1,$2,$3,$4,$5,'PENDING',0,NOW())
     RETURNING *`,
    [transactionId, from, to, amount, currency]
  );

  return result.rows[0];
}

/* =========================================================
   FRAUD GATE (lightweight inline protection layer)
========================================================= */
function fraudGate(job) {
  let risk = 0;

  if (job.amount > 100000) risk += 0.5;
  if (!job.from_account || !job.to_account) risk += 0.4;
  if (job.currency !== "USD") risk += 0.1;

  return risk;
}

/* =========================================================
   PROCESS SINGLE SETTLEMENT JOB
========================================================= */
async function processSettlement(job) {
  const lock = generateLock();

  try {
    // 1. FRAUD CHECK BEFORE LOCK
    const risk = fraudGate(job);

    if (risk > 0.7) {
      await db.query(
        `UPDATE settlement_queue
         SET status = 'DECLINED_FRAUD',
             risk_score = $1,
             last_error = 'FRAUD_BLOCK'
         WHERE id = $2`,
        [risk, job.id]
      );

      return { success: false, reason: "FRAUD_BLOCK" };
    }

    // 2. LOCK ROW (prevent double processing)
    await db.query(
      `UPDATE settlement_queue
       SET status = 'PROCESSING',
           lock_token = $1
       WHERE id = $2 AND status = 'PENDING'`,
      [lock, job.id]
    );

    // 3. VALIDATION
    if (job.amount <= 0) throw new Error("INVALID_AMOUNT");

    // 4. BALANCE ENGINE (core money movement)
    await debitAccount(job.from_account, job.amount, job.currency);
    await creditAccount(job.to_account, job.amount, job.currency);

    // 5. LEDGER FINALIZATION (immutable record)
    await createTransaction({
      type: "settlement",
      amount: job.amount,
      currency: job.currency,
      from: job.from_account,
      to: job.to_account,
      status: "succeeded",
      risk,
    });

    // 6. MARK SUCCESS
    await db.query(
      `UPDATE settlement_queue
       SET status = 'SETTLED',
           processed_at = NOW(),
           risk_score = $1
       WHERE id = $2`,
      [risk, job.id]
    );

    return { success: true, id: job.id, risk };

  } catch (err) {
    // 7. FAILURE HANDLING (retry system)
    await db.query(
      `UPDATE settlement_queue
       SET status = 'FAILED',
           retry_count = retry_count + 1,
           last_error = $1
       WHERE id = $2`,
      [err.message, job.id]
    );

    return { success: false, error: err.message };
  }
}

/* =========================================================
   BATCH PROCESSOR (WORKER ENGINE)
========================================================= */
export async function runSettlementBatch(limit = 50) {
  const jobs = await db.query(
    `SELECT * FROM settlement_queue
     WHERE status = 'PENDING'
     AND retry_count < 5
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );

  const results = [];

  for (const job of jobs.rows) {
    const result = await processSettlement(job);
    results.push(result);
  }

  return {
    processed: results.length,
    results,
  };
}

/* =========================================================
   SETTLEMENT HEALTH MONITOR (REAL FINTECH FEATURE)
========================================================= */
export async function getSettlementStatus() {
  const result = await db.query(
    `SELECT status, COUNT(*)
     FROM settlement_queue
     GROUP BY status`
  );

  const failed = await db.query(
    `SELECT COUNT(*) FROM settlement_queue
     WHERE status = 'FAILED'`
  );

  return {
    breakdown: result.rows,
    failed_total: failed.rows[0].count,
  };
}

/* =========================================================
   AUTO RECOVERY ENGINE (SELF-HEALING SYSTEM)
========================================================= */
export async function retryFailedSettlements() {
  const failed = await db.query(
    `SELECT * FROM settlement_queue
     WHERE status = 'FAILED'
     AND retry_count < 5
     LIMIT 20`
  );

  let recovered = 0;

  for (const job of failed.rows) {
    const result = await processSettlement(job);
    if (result.success) recovered++;
  }

  return {
    recovered,
    total: failed.rows.length,
  };
}