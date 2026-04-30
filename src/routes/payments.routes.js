import { broadcast } from "../realtime/socket.server.js";
import { hold, debit } from "../services/balance.service.js";
import express from "express";

import {
  fraudScore,
  learnFraud,
  classifyRisk,
} from "../services/fraudAI.service.js";

import { createTransaction } from "../services/ledger.service.js";
import { queueSettlement } from "../services/settlement.service.js";

const router = express.Router();

/* =========================================================
   CHARGE (AI FRAUD + REAL-TIME + SETTLEMENT PIPELINE)
========================================================= */
router.post("/charge", async (req, res) => {
  const {
    amount,
    currency,
    from,
    to,
    velocity = 1,
    countryRisk = 0,
    entityId,
  } = req.body;

  /* =========================================================
     1. 🚨 FRAUD SCORING (AI BRAIN)
  ========================================================= */
  const risk = await fraudScore({
    amount,
    velocity,
    countryRisk,
    entityId,
  });

  const riskLevel = classifyRisk(risk);

  /* =========================================================
     2. 🚫 HIGH RISK BLOCK
  ========================================================= */
  if (riskLevel === "HIGH") {
    await learnFraud({
      entityId,
      amount,
      velocity,
      countryRisk,
      risk,
      outcome: "declined",
    });

    // 🔴 REAL-TIME FRAUD EVENT
    broadcast("fraud_alert", {
      entityId,
      amount,
      risk,
      riskLevel,
      status: "DECLINED",
    });

    return res.json({
      success: false,
      status: "DECLINED_FRAUD_AI",
      risk,
      riskLevel,
    });
  }

  /* =========================================================
     3. 💾 LEDGER ENTRY (IMMUTABLE FINANCIAL RECORD)
  ========================================================= */
  const tx = await createTransaction({
    type: "charge",
    amount,
    currency,
    from,
    to,
    status: "succeeded",
    risk,
  });

  /* =========================================================
     4. 💰 BALANCE HOLD (OPTIONAL LIQUIDITY CONTROL)
  ========================================================= */
  if (hold) {
    await hold(from, amount, currency);
  }

  /* =========================================================
     5. 🚀 SETTLEMENT QUEUE (ASYNC PAYMENT ENGINE)
  ========================================================= */
  const settlement = await queueSettlement({
    transactionId: tx.id,
    from,
    to,
    amount,
    currency,
  });

  /* =========================================================
     6. 📡 REAL-TIME PAYMENT EVENT STREAM (IMPORTANT STEP)
  ========================================================= */

  // PAYMENT CREATED EVENT
  broadcast("payment_created", {
    transaction: tx,
    risk,
    riskLevel,
  });

  // SETTLEMENT QUEUED EVENT
  broadcast("settlement_queued", {
    transactionId: tx.id,
    status: "PENDING",
    settlementId: settlement?.id,
  });

  /* =========================================================
     7. 🧠 AI LEARNING LOOP (SELF-IMPROVING SYSTEM)
  ========================================================= */
  await learnFraud({
    entityId,
    amount,
    velocity,
    countryRisk,
    risk,
    outcome: "approved",
  });

  /* =========================================================
     RESPONSE
  ========================================================= */
  res.json({
    success: true,
    transaction: tx,
    risk,
    riskLevel,
    settlement: "queued",
  });
});

export default router;