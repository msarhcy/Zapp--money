import { broadcast } from "../realtime/socket.server.js";
import { fraudScore, learnFraud, classifyRisk } from "../services/fraudAI.service.js";
import { MoneyEngine } from "../core/moneyEngine.js";

export async function charge(req, res) {
  const {
    amount,
    currency,
    from,
    to,
    velocity = 1,
    countryRisk = 0,
    entityId,
  } = req.body;

  const risk = await fraudScore({ amount, velocity, countryRisk, entityId });
  const riskLevel = classifyRisk(risk);

  if (riskLevel === "HIGH") {
    await learnFraud({ entityId, amount, velocity, countryRisk, risk, outcome: "declined" });
    broadcast("fraud_alert", { entityId, amount, risk, riskLevel, status: "DECLINED" });
    return res.json({ success: false, status: "DECLINED_FRAUD_AI", risk, riskLevel });
  }

  const idempotencyKey = req.headers["idempotency-key"] || null;
  const result = await MoneyEngine.createTransaction(
    { type: "charge", amount, currency, from, to, risk },
    idempotencyKey
  );

  broadcast("payment_created", { transaction: result.transaction, risk, riskLevel });
  broadcast("settlement_queued", {
    transactionId: result.transaction.id,
    status: "PENDING",
    settlementId: result.settlement?.id,
  });

  await learnFraud({ entityId, amount, velocity, countryRisk, risk, outcome: "approved" });

  return res.json({
    success: true,
    transaction: result.transaction,
    risk,
    riskLevel,
    settlement: "queued",
  });
}
