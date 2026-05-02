import crypto from "crypto";
import { eventBus } from "../events/eventBus.js";
import { updateExternalStatus } from "./externalSettlementBridge.js";

export function verifyWebhookSignature(body, signature, secret = process.env.PAYMENTS_WEBHOOK_SECRET || "secret") {
  const mac = crypto.createHmac("sha256", secret).update(JSON.stringify(body)).digest("hex");
  return mac === signature;
}

export async function processWebhook({ provider, body, signature, replayEngine }) {
  if (!verifyWebhookSignature(body, signature)) throw new Error("INVALID_WEBHOOK_SIGNATURE");
  const lag = Date.now() - Number(body.sentAt || Date.now());
  if (body.status === "CONFIRMED") {
    await updateExternalStatus(body.internalTxId, provider, "CONFIRMED");
    eventBus.emit("EXTERNAL_PAYMENT_CONFIRMED", { provider, internalTxId: body.internalTxId, externalRef: body.externalRef, webhookLagMs: lag });
  } else {
    await updateExternalStatus(body.internalTxId, provider, "FAILED");
    eventBus.emit("EXTERNAL_PAYMENT_FAILED", { provider, internalTxId: body.internalTxId, externalRef: body.externalRef, webhookLagMs: lag });
    await replayEngine?.replayBatch?.({ limit: 1, mode: "SAFE_REPLAY" });
  }
  return { ok: true };
}
