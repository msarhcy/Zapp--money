import { supabaseAdmin } from "../lib/supabaseAdmin.ts"
import { aiDecision } from "../lib/ai/orchestrator.ts"

export default async function handler(req: any, res: any) {
  const { senderId, receiverId, amount } = req.body

  if (!amount || amount <= 0)
    return res.status(400).json({ error: "Invalid amount" })

  // Load wallets
  const { data: sender } = await supabaseAdmin
    .from("wallets")
    .select("*")
    .eq("user_id", senderId)
    .single()

  const { data: receiver } = await supabaseAdmin
    .from("wallets")
    .select("*")
    .eq("user_id", receiverId)
    .single()

  if (!sender || sender.balance < amount)
    return res.status(400).json({ error: "Insufficient funds" })
let ml = { rail: "WALLET", confidence: 0 }

try {
  const res = await fetch(process.env.ML_API_URL + "/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount,
      user_trust: sender.trust_score || 0.5,
      tx_count: sender.tx_count || 1
    })
  })

  ml = await res.json()
} catch {}
const selectedRail =
  ml.confidence > 0.7 ? ml.rail : ai.rail

  // AI decision
  const ai = aiDecision(sender, amount)
  let ml = { rail: "WALLET", confidence: 0 }

try {
  const res = await fetch(process.env.ML_API_URL + "/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount,
      user_trust: sender.trust_score || 0.5,
      tx_count: sender.tx_count || 1
    })
  })

  ml = await res.json()
} catch (e) {
  console.log("ML service failed, using fallback")
}

  if (ai.decision === "REVIEW") {
    return res.status(403).json({ error: "Transaction flagged for review" })
  }

  const { data, error } = await supabaseAdmin.rpc("process_transfer", {
  sender: senderId,
  receiver: receiverId,
  amount
})

if (error || !data.success) {
  return res.status(400).json({
    error: data?.error || "Transfer failed"
  })
}

  // TELEMETRY (for ML later)
  await supabaseAdmin.from("ai_telemetry").insert({
    rail_used: selectedRail,
    amount,
    success: true,
    latency: 200,
    cost: 0
  })

  return res.json({ success: true })
}
console.log("AI:", ai)
console.log("ML:", ml)
console.log("Final Rail:", selectedRail)
const { data, error } = await supabaseAdmin.rpc("request_withdrawal", {
  user_id,
  amount,
  payout_id
})