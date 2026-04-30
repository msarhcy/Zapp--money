import { z } from "zod";
import { MoneyEngine } from "../core/moneyEngine.js";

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

  const { amount, currency, from, to } = parsed.data;
  const idempotencyKey = req.headers["idempotency-key"] || null;

  const result = await MoneyEngine.createTransaction(
    { type: "charge", amount, currency, from, to, risk: 0 },
    idempotencyKey
  );

  return res.json({
    success: true,
    transaction: result.transaction,
    settlement: "queued",
  });
}
