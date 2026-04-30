const settlementService = require("../services/settlement.service");

/**
 * SEND PAYMENT
 */
exports.sendPayment = async (req, res) => {
  try {
    const {
      senderId,
      receiverId,
      amount,
      fromCurrency,
      toCurrency,
      idempotencyKey
    } = req.body;

    if (!senderId || !receiverId || !amount) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields"
      });
    }

    const result = await settlementService.processSettlement({
      senderId,
      receiverId,
      amount,
      fromCurrency,
      toCurrency,
      idempotencyKey
    });

    return res.json(result);

  } catch (err) {
    console.error("Payment error:", err.message);

    return res.status(500).json({
      success: false,
      error: "PAYMENT_FAILED"
    });
  }
};

/**
 * GET PAYMENT STATUS (from queue)
 */
exports.getStatus = async (req, res) => {
  const pool = require("../config/db");

  const result = await pool.query(
    "SELECT * FROM settlement_queue WHERE transaction_id = $1",
    [req.params.id]
  );

  if (!result.rows.length) {
    return res.status(404).json({
      success: false,
      error: "NOT_FOUND"
    });
  }

  res.json({
    success: true,
    data: result.rows[0]
  });
};