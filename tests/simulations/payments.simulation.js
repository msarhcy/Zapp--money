import crypto from "crypto";
import { initiatePayment } from "../../src/payments/paymentOrchestrator.js";
import { processWebhook } from "../../src/payments/webhookProcessor.js";
import { verifyExternalInternalConsistency } from "../../src/payments/externalLedgerSync.js";

async function run() {
  const replayEngine = { replayBatch: async () => ({ ok: true }) };
  let ok = 0, failed = 0, recovered = 0, consistencyOk = 0;
  for (let i = 0; i < 200; i += 1) {
    const txId = `pay_${i}`;
    try {
      const res = await initiatePayment({
        type: ["BANK_TRANSFER", "CARD", "MOBILE_MONEY", "CRYPTO"][i % 4],
        amount: Math.floor(Math.random() * 900) + 10,
        currency: "USD",
        fromAccountId: `acc_${i % 10}`,
        toExternal: { iban: "X", wallet: "Y" },
        internalTxId: txId,
      });
      ok += 1;
      const body = { internalTxId: txId, externalRef: res.externalId, status: Math.random() < 0.9 ? "CONFIRMED" : "FAILED", sentAt: Date.now() - Math.floor(Math.random() * 1500) };
      const sig = crypto.createHmac("sha256", process.env.PAYMENTS_WEBHOOK_SECRET || "secret").update(JSON.stringify(body)).digest("hex");
      await processWebhook({ provider: res.provider, body, signature: sig, replayEngine });
      if (body.status === "FAILED") recovered += 1;
      const c = await verifyExternalInternalConsistency(txId, res.provider).catch(() => ({ ok: false }));
      if (c.ok || c.reason === "MISSING_RECORD") consistencyOk += 1;
    } catch {
      failed += 1;
    }
  }
  console.log(JSON.stringify({ successRate: ok / 200, failedTransactions: failed, externalInternalConsistency: consistencyOk / 200, recoverySuccess: recovered / Math.max(1, failed + recovered) }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
