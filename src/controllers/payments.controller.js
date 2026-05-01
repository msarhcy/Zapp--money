import { z } from "zod";
<<<<<<< HEAD
import { broadcast } from "../realtime/socket.server.js";
import { fraudScore, learnFraud, classifyRisk } from "../services/fraudAI.service.js";
import { hasSufficientFunds } from "../services/balance.service.js";
=======
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
import { MoneyEngine } from "../core/moneyEngine.js";
import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";

const chargeSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().min(3).max(3),
  from: z.string().min(2),
  to: z.string().min(2),
  velocity: z.number().nonnegative().default(1),
  countryRisk: z.number().min(0).max(1).default(0),
  entityId: z.string().min(1).optional(),
}).refine((data) => data.from !== data.to, {
  message: "SELF_TRANSFER_NOT_ALLOWED",
  path: ["to"],
});

export async function charge(req, res) {
  const parsed = chargeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: "INVALID_REQUEST", details: parsed.error.flatten() });
  }

<<<<<<< HEAD
  const { amount, currency, from, to, velocity, countryRisk, entityId } = parsed.data;

  const enoughBalance = await hasSufficientFunds(from, amount, currency);
  if (!enoughBalance) {
    return res.status(400).json({ success: false, error: "INSUFFICIENT_FUNDS" });
  }

  const risk = await fraudScore({ amount, velocity, countryRisk, entityId });
  const riskLevel = classifyRisk(risk);
  eventBus.emit(EVENT_TYPES.FRAUD_SCORE_GENERATED, {
    amount,
    currency,
    entityId: entityId || null,
    risk,
    riskLevel,
    velocity,
    countryRisk,
  });

  if (riskLevel === "HIGH") {
    await learnFraud({ entityId, amount, velocity, countryRisk, risk, outcome: "declined" });
    broadcast("fraud_alert", { entityId, amount, risk, riskLevel, status: "DECLINED" });
    return res.json({ success: false, status: "DECLINED_FRAUD_AI", risk, riskLevel });
  }

  const idempotencyKey = req.headers["idempotency-key"] || null;
  const result = await MoneyEngine.createTransaction({ type: "charge", amount, currency, from, to, risk }, idempotencyKey);

  broadcast("payment_created", { transaction: result.transaction, risk, riskLevel });
  broadcast("settlement_queued", {
    transactionId: result.transaction.id,
    status: "PENDING",
    settlementId: result.settlement?.id,
  });

  await learnFraud({ entityId, amount, velocity, countryRisk, risk, outcome: "approved" });
=======
  const { amount, currency, from, to } = parsed.data;
  const idempotencyKey = req.headers["idempotency-key"] || null;

  const result = await MoneyEngine.createTransaction(
    { type: "charge", amount, currency, from, to, risk: 0 },
    idempotencyKey
  );
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb

  return res.json({
    success: true,
    transaction: result.transaction,
<<<<<<< HEAD
    risk,
    riskLevel,
=======
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
    settlement: "queued",
  });
}
