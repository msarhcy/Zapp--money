import { MoneyEngine } from "../core/moneyEngine.js";

export async function sendMoney(req, res, next) {
  try {
    const { senderId, receiverId, amount, currency = "ZAR" } = req.body ?? {};
    if (!senderId || !receiverId || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: "INVALID_INPUT" });
    }

    const result = await MoneyEngine.createTransaction(
      {
        type: "transfer",
        from: String(senderId),
        to: String(receiverId),
        amount: Number(amount),
        currency: String(currency).toUpperCase(),
        risk: 0.1,
      },
      req.headers["idempotency-key"] || null
    );

    return res.status(201).json({
      success: true,
      transactionId: result.transaction?.id || result.id,
      status: result.settlement?.status || "PENDING",
    });
  } catch (error) {
    return next(error);
  }
}
