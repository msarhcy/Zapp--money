import crypto from "crypto";
import { runConsensusProposal } from "../../consensusEngine.js";
import { controlPlane } from "../../controlPlane.js";
import { recordTransfer } from "../../ledger/eventSourcedLedger.js";

export async function createTransaction(req, res, next) {
  try {
    const { fromAccountId, toAccountId, amount, currency = "ZAR", type = "transfer", risk = 0.1 } = req.body ?? {};

    if (!fromAccountId || !toAccountId || !amount || Number(amount) <= 0 || !currency) {
      return res.status(400).json({ success: false, error: "INVALID_INPUT" });
    }

    controlPlane.assert("write");
    let consensus = null;
    if (Number(amount) > Number(process.env.CONSENSUS_THRESHOLD || 1000)) {
      controlPlane.assert("consensus");
      consensus = await runConsensusProposal({ amount: Number(amount), risk: Number(risk || 0.1) });
      if (!consensus.quorum) {
        return res.status(202).json({ success: false, status: "CONSENSUS_PENDING_REPLAY", consensus });
      }
    }

    const transactionId = req.headers["idempotency-key"] || crypto.randomUUID();
    await recordTransfer({
      from: String(fromAccountId),
      to: String(toAccountId),
      amount: Number(amount),
      currency: String(currency).toUpperCase(),
      transactionId,
    });

    return res.status(201).json({ success: true, transactionId, status: "EVENT_LOGGED", consensus, type });
  } catch (error) {
    return next(error);
  }
}
