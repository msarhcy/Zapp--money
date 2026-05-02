import { runConsensusProposal } from "../../consensusEngine.js";
import { controlPlane } from "../../controlPlane.js";
import { MoneyEngine } from "../../core/moneyEngine.js";

export async function createTransaction(req, res, next) {
  try {
    const { fromAccountId, toAccountId, amount, currency = "ZAR", type = "transfer", risk = 0.1 } = req.body ?? {};

    if (!fromAccountId || !toAccountId || !amount || Number(amount) <= 0 || !currency) {
      return res.status(400).json({ success: false, error: "INVALID_INPUT" });
    }

    controlPlane.assert("write");
    const idempotencyKey = req.headers["idempotency-key"] || null;
    let consensus = null;
    if (Number(amount) > Number(process.env.CONSENSUS_THRESHOLD || 1000)) {
      controlPlane.assert("consensus");
      consensus = await runConsensusProposal({ amount: Number(amount), risk: Number(risk || 0.1) });
      if (!consensus.quorum) {
        return res.status(202).json({ success: false, status: "CONSENSUS_PENDING_REPLAY", consensus });
      }
    }

    const result = await MoneyEngine.createTransaction(
      {
        type,
        from: String(fromAccountId),
        to: String(toAccountId),
        amount: Number(amount),
        currency: String(currency).toUpperCase(),
        risk: Number(risk || 0.1),
      },
      idempotencyKey
    );

    return res.status(201).json({
      success: true,
      transactionId: result.transaction?.id || result.transactionId || result.id,
      status: result.settlement?.status || "PENDING",
      consensus,
    });
  } catch (error) {
    return next(error);
  }
}
