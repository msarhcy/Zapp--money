import { db } from "../db/index.js";
import { broadcast } from "../realtime/socket.server.js";

import {
  createTransaction as createLedgerTransaction,
  debit,
  credit,
  getBalance,
  assertDoubleEntry,
} from "../services/ledger.service.js";

import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { systemGovernor } from "../governance/systemGovernor.js";
import {
  getGovernanceMode,
  GOVERNANCE_MODE,
} from "../governance/governanceMode.js";

/* =========================================================
   STATUS
========================================================= */
const STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SETTLED: "SETTLED",
  FAILED: "FAILED",
};

/* =========================================================
   FRAUD CACHE (SAFE + BOUNDED)
========================================================= */
const fraudState = new Map();
const MAX_FRAUD_CACHE = 5000;

function trimFraudCache() {
  if (fraudState.size <= MAX_FRAUD_CACHE) return;
  const firstKey = fraudState.keys().next().value;
  fraudState.delete(firstKey);
}

/* =========================================================
   FRAUD LISTENERS
========================================================= */
eventBus.on(EVENT_TYPES.FRAUD_DECISION_MADE, (event) => {
  trimFraudCache();
  fraudState.set(event.transactionId, {
    risk: event.risk,
    decision: event.decision,
  });
});

eventBus.on(EVENT_TYPES.FRAUD_BLOCK_TRANSACTION, (event) => {
  fraudState.set(event.transactionId, {
    risk: event.risk,
    decision: "BLOCK",
  });
});

/* =========================================================
   CREATE TRANSACTION
========================================================= */
export async function createTransaction(data, idempotencyKey = null) {
  const mode = getGovernanceMode();

  const gov = systemGovernor.canExecute({
    amount: data.amount,
    risk: data.risk || 0,
    type: data.type || "transaction",
  });

  // 🔥 SIMULATION OVERRIDE (SAFE TEST MODE)
  const isSimulation = mode === GOVERNANCE_MODE.SIMULATION;

  if (!gov.ok && !isSimulation) {
    throw new Error(`GOVERNANCE_BLOCK:${gov.reason}`);
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const tx = await createLedgerTransaction(
      { ...data, status: "pending" },
      idempotencyKey,
      client
    );

    const settlement = await client.query(
      `INSERT INTO settlement_queue
       (transaction_id, from_account, to_account, amount, currency, status, retry_count, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,0,NOW(),NOW())
       ON CONFLICT (transaction_id) DO UPDATE SET transaction_id = EXCLUDED.transaction_id
       RETURNING *`,
      [
        tx.id,
        data.from,
        data.to,
        data.amount,
        data.currency || "USD",
        STATUS.PENDING,
      ]
    );

    await client.query("COMMIT");

    eventBus.emit(EVENT_TYPES.TRANSACTION_CREATED, {
      amount: data.amount,
      currency: data.currency || "USD",
      from: data.from,
      to: data.to,
      settlementId: settlement.rows[0]?.id || null,
    });

    eventBus.emit(EVENT_TYPES.SETTLEMENT_QUEUED, {
      settlementId: settlement.rows[0]?.id || null,
      status: STATUS.PENDING,
    });

    systemGovernor.registerExecution({
      amount: data.amount,
      type: data.type || "transaction",
    });

    return { transaction: tx, settlement: settlement.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/* =========================================================
   SETTLEMENT ENGINE
========================================================= */
async function settleOnce(transactionId) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // 🔴 FRAUD GATE
    const fraud = fraudState.get(transactionId);

    if (fraud?.decision === "BLOCK") {
      await client.query("ROLLBACK");

      return {
        success: false,
        status: STATUS.FAILED,
        error: "BLOCKED_BY_FRAUD_ENGINE",
      };
    }

    const lock = await client.query(
      `SELECT * FROM settlement_queue WHERE transaction_id = $1 FOR UPDATE`,
      [transactionId]
    );

    if (!lock.rows.length) throw new Error("SETTLEMENT_NOT_FOUND");

    const job = lock.rows[0];

    if (job.status !== STATUS.PENDING) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status };
    }

    const updated = await client.query(
      `UPDATE settlement_queue
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND status = $3`,
      [STATUS.PROCESSING, job.id, STATUS.PENDING]
    );

    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");
      return { success: true, skipped: true, status: job.status };
    }

    // =====================================================
    // VALIDATION
    // =====================================================
    if (!job.from_account || !job.to_account || Number(job.amount) <= 0) {
      throw new Error("INVALID_SETTLEMENT_REQUEST");
    }

    const fromBalance = await getBalance(
      job.from_account,
      job.currency,
      client
    );

    const amountCents = Math.round(Number(job.amount) * 100);

    if (fromBalance < amountCents) {
      throw new Error("INSUFFICIENT_FUNDS");
    }

    // =====================================================
    // LEDGER EXECUTION
    // =====================================================
    await debit(
      job.from_account,
      Number(job.amount),
      transactionId,
      job.currency,
      client
    );

    await credit(
      job.to_account,
      Number(job.amount),
      transactionId,
      job.currency,
      client
    );

    await assertDoubleEntry(transactionId, client);

    // =====================================================
    // FINALIZE
    // =====================================================
    await client.query(
      `UPDATE settlement_queue
       SET status = $1, processed_at = NOW(), updated_at = NOW(), last_error = NULL
       WHERE id = $2 AND status = $3`,
      [STATUS.SETTLED, job.id, STATUS.PROCESSING]
    );

    await client.query("COMMIT");

    // =====================================================
    // EVENTS (POST COMMIT)
    // =====================================================
    eventBus.emit(EVENT_TYPES.SETTLEMENT_COMPLETED, {
      settlementId: job.id,
      status: STATUS.SETTLED,
    });

    eventBus.emit(EVENT_TYPES.TRANSACTION_PROCESSED, {
      settlementId: job.id,
      status: STATUS.SETTLED,
    });

    broadcast("settlement_completed", {
      transactionId,
      settlementId: job.id,
      status: STATUS.SETTLED,
    });

    return { success: true, status: STATUS.SETTLED, id: job.id };
  } catch (error) {
    try {
      await client.query("ROLLBACK");

      await client.query(
        `UPDATE settlement_queue
         SET status = $1, retry_count = retry_count + 1, updated_at = NOW(), last_error = $2
         WHERE transaction_id = $3 AND status = $4`,
        [STATUS.FAILED, error.message, transactionId, STATUS.PROCESSING]
      );
    } catch (e) {
      console.error("Settlement failure update error:", e.message);
    }

    return {
      success: false,
      status: STATUS.FAILED,
      error: error.message,
    };
  } finally {
    client.release();
  }
}

/* =========================================================
   RETRY WRAPPER
========================================================= */
export async function settleTransaction(transactionId, maxRetries = 2) {
  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      return await settleOnce(transactionId);
    } catch (error) {
      if (error.code !== "40P01" || attempt === maxRetries) {
        return {
          success: false,
          status: STATUS.FAILED,
          error: error.message,
        };
      }

      await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
      attempt++;
    }
  }
}

/* =========================================================
   EXPORT ENGINE
========================================================= */
export const MoneyEngine = {
  createTransaction,
  settleTransaction,
  STATUS,
};