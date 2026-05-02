import { supabaseAdmin } from "../src/lib/supabaseAdmin.js";

function defaultDecision() {
  return { rail: "WALLET", confidence: 0 };
}

export default async function handler(req: any, res: any) {
  if (req.method && req.method !== "POST") {
    return res.status(405).json({ success: false, error: "METHOD_NOT_ALLOWED" });
  }

  const { senderId, receiverId, amount } = req.body ?? {};

  if (!senderId || !receiverId || !amount || Number(amount) <= 0) {
    return res.status(400).json({ success: false, error: "INVALID_INPUT" });
  }

  const numericAmount = Number(amount);

  const { data: sender, error: senderError } = await supabaseAdmin
    .from("wallets")
    .select("*")
    .eq("user_id", senderId)
    .single();

  const { data: receiver, error: receiverError } = await supabaseAdmin
    .from("wallets")
    .select("*")
    .eq("user_id", receiverId)
    .single();

  if (senderError || receiverError || !sender || !receiver) {
    return res.status(404).json({ success: false, error: "WALLET_NOT_FOUND" });
  }

  if (Number(sender.balance) < numericAmount) {
    return res.status(400).json({ success: false, error: "INSUFFICIENT_FUNDS" });
  }

  let mlDecision = defaultDecision();
  if (process.env.ML_API_URL) {
    try {
      const mlResponse = await fetch(`${process.env.ML_API_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          user_trust: sender.trust_score || 0.5,
          tx_count: sender.tx_count || 1,
        }),
      });

      if (mlResponse.ok) {
        const payload = await mlResponse.json();
        mlDecision = {
          rail: payload?.rail || "WALLET",
          confidence: Number(payload?.confidence || 0),
        };
      }
    } catch {
      mlDecision = defaultDecision();
    }
  }

  const selectedRail = mlDecision.confidence > 0.7 ? mlDecision.rail : "WALLET";

  const { data: transferResult, error: transferError } = await supabaseAdmin.rpc("process_transfer", {
    sender: senderId,
    receiver: receiverId,
    amount: numericAmount,
  });

  if (transferError || !transferResult?.success) {
    return res.status(400).json({
      success: false,
      error: transferResult?.error || transferError?.message || "TRANSFER_FAILED",
    });
  }

  await supabaseAdmin.from("ai_telemetry").insert({
    rail_used: selectedRail,
    amount: numericAmount,
    success: true,
    latency: 200,
    cost: 0,
  });

  return res.json({
    success: true,
    decision: { rail: selectedRail, confidence: mlDecision.confidence },
    transfer: transferResult,
  });
}
