import { hold, debit } from "../services/balance.service.js";
import express from "express";
import { fraudScore, learnFraud, classifyRisk } from "../services/fraudAI.service.js";
import { createTransaction } from "../services/ledger.service.js";

const router = express.Router();

/* =========================================================
   CHARGE (AI FRAUD EVOLUTION ACTIVE)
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

  const risk = await fraudScore({
    amount,
    velocity,
    countryRisk,
    entityId,
  });

  const riskLevel = classifyRisk(risk);

  /* -------------------------
     BLOCK HIGH RISK
  -------------------------- */
  if (riskLevel === "HIGH") {
    await learnFraud({
      entityId,
      amount,
      velocity,
      countryRisk,
      risk,
      outcome: "declined",
    });

    return res.json({
      success: false,
      status: "DECLINED_FRAUD_AI",
      risk,
      riskLevel,
    });
  }

  /* -------------------------
     APPROVE TRANSACTION
  -------------------------- */
  const tx = await createTransaction({
    type: "charge",
    amount,
    currency,
    from,
    to,
    status: "succeeded",
    risk,
  });

  /* -------------------------
     FEEDBACK LOOP (AI LEARNING)
  -------------------------- */
  await learnFraud({
    entityId,
    amount,
    velocity,
    countryRisk,
    risk,
    outcome: "approved",
  });

  res.json({
    success: true,
    transaction: tx,
    risk,
    riskLevel,
  });
});

export default router;