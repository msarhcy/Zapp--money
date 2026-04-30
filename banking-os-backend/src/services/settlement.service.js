const pool = require("../config/db");
const { v4: uuidv4 } = require("uuid");
const fraudService = require("./fraud.service");
const fxService = require("./fx.service");

/**
 * ==========================================
 * PAYMENT SETTLEMENT ENGINE v1
 * ==========================================
 */
exports.processSettlement = async ({
  senderId,
  receiverId,
  amount,
  fromCurrency = "ZAR",
  toCurrency = "ZAR",
  idempotencyKey
}) => {

  // =====================================================
  // 1. IDEMPOTENCY CHECK (CRITICAL FOR PAYMENT NETWORKS)
  // =====================================================
  const existing = await pool.query(
    "SELECT * FROM settlement_queue WHERE idempotency_key = $1",
    [idempotencyKey]
  );

  if (existing.rows.length > 0) {
    return {
      success: true,
      cached: true,
      transaction: existing.rows[0]
    };
  }

  // =====================================================
  // 2. FETCH WALLETS (LOCKED READ)
  // =====================================================
  const senderWallet = await pool.query(
    "SELECT * FROM wallets WHERE user_id = $1 FOR UPDATE",
    [senderId]
  );

  const receiverWallet = await pool.query(
    "SELECT * FROM wallets WHERE user_id = $1 FOR UPDATE",
    [receiverId]
  );

  if (!senderWallet.rows[0] || !receiverWallet.rows[0]) {
    return { success: false, error: "Wallet not found" };
  }

  // =====================================================
  // 3. FRAUD CHECK (RISK GATE)
  // =====================================================
  const fraud = await fraudService.fraudCheck(
    amount,
    senderWallet.rows[0].available_balance
  );

  if (fraud.action === "BLOCK") {
    return { success: false, status: "BLOCKED", fraud };
  }

  // =====================================================
  // 4. FX CONVERSION ENGINE
  // =====================================================
  const fx = fxService.fxConvert(amount, fromCurrency, toCurrency);

  const finalAmount = fx.convertedAmount;

  // =====================================================
  // 5. BALANCE CHECK
  // =====================================================
  if (senderWallet.rows[0].available_balance < amount) {
    return { success: false, error: "INSUFFICIENT_FUNDS" };
  }

  // =====================================================
  // 6. CREATE SETTLEMENT RECORD (QUEUE FIRST)
  // =====================================================
  const settlementId = uuidv4();

  await pool.query(
    `INSERT INTO settlement_queue
     (id, transaction_id, sender_node, receiver_node, amount, currency, fx_rate, status, idempotency_key, risk_score)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      settlementId,
      settlementId,
      senderId,
      receiverId,
      amount,
      fromCurrency,
      fx.rate,
      "PROCESSING",
      idempotencyKey,
      fraud.risk
    ]
  );

  // =====================================================
  // 7. DOUBLE ENTRY LEDGER (CORE BANKING RULE)
  // =====================================================

  const txId = uuidv4();

  // debit sender
  await pool.query(
    `INSERT INTO ledger_entries (id, transaction_id, wallet_id, type, amount)
     VALUES ($1,$2,$3,'debit',$4)`,
    [uuidv4(), txId, senderWallet.rows[0].id, amount]
  );

  // credit receiver
  await pool.query(
    `INSERT INTO ledger_entries (id, transaction_id, wallet_id, type, amount)
     VALUES ($1,$2,$3,'credit',$4)`,
    [uuidv4(), txId, receiverWallet.rows[0].id, finalAmount]
  );

  // =====================================================
  // 8. WALLET BALANCE UPDATE (FAST PATH)
  // =====================================================

  await pool.query(
    "UPDATE wallets SET available_balance = available_balance - $1 WHERE user_id = $2",
    [amount, senderId]
  );

  await pool.query(
    "UPDATE wallets SET available_balance = available_balance + $1 WHERE user_id = $2",
    [finalAmount, receiverId]
  );

  // =====================================================
  // 9. FINALIZE SETTLEMENT
  // =====================================================

  await pool.query(
    `UPDATE settlement_queue
     SET status = 'SETTLED', processed_at = NOW()
     WHERE id = $1`,
    [settlementId]
  );

  return {
    success: true,
    transactionId: txId,
    settlementId,
    fx,
    fraud
  };
};