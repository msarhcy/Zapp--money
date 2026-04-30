import app from "./src/app.js";

const PORT = 3000;

/* =========================================================
   IN-MEMORY LEDGER (replace with DB later)
========================================================= */
const transactions = [];
const idempotencyMap = new Map();

/* =========================================================
   AI RISK ENGINE (v4 CORE UPGRADE POINT)
========================================================= */
function calculateRisk(amount, source) {
  let risk = 0.1;

  if (amount > 50000) risk += 0.5;
  if (!source) risk += 0.3;
  if (amount > 100000) risk += 0.2;

  return Math.min(risk, 1);
}

/* =========================================================
   CHARGE (STRIPE PRO CORE v4)
========================================================= */
app.post("/charge", (req, res) => {
  const { amount, currency = "USD", source, idempotencyKey } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({
      success: false,
      error: "Invalid amount",
    });
  }

  /* -------------------------
     IDEMPOTENCY CHECK
  -------------------------- */
  if (idempotencyKey && idempotencyMap.has(idempotencyKey)) {
    return res.json({
      success: true,
      cached: true,
      transaction: idempotencyMap.get(idempotencyKey),
    });
  }

  /* -------------------------
     RISK ENGINE (AI READY)
  -------------------------- */
  const risk = calculateRisk(amount, source);

  if (risk > 0.7) {
    return res.json({
      success: false,
      status: "DECLINED_RISK_ENGINE",
      risk,
    });
  }

  const transaction = {
    id: "txn_" + Date.now(),
    type: "charge",
    amount,
    currency,
    source,
    status: "succeeded",
    risk,
    createdAt: new Date(),
  };

  transactions.push(transaction);

  if (idempotencyKey) {
    idempotencyMap.set(idempotencyKey, transaction);
  }

  res.json({
    success: true,
    transaction,
  });
});

/* =========================================================
   REFUND (SAFE STATE CHECK)
========================================================= */
app.post("/refund", (req, res) => {
  const { transactionId } = req.body;

  const tx = transactions.find((t) => t.id === transactionId);

  if (!tx) {
    return res.status(404).json({
      success: false,
      error: "Transaction not found",
    });
  }

  if (tx.type !== "charge") {
    return res.status(400).json({
      success: false,
      error: "Only charges can be refunded",
    });
  }

  const refund = {
    id: "ref_" + Date.now(),
    type: "refund",
    originalTransaction: transactionId,
    amount: tx.amount,
    status: "succeeded",
    createdAt: new Date(),
  };

  transactions.push(refund);

  res.json({
    success: true,
    refund,
  });
});

/* =========================================================
   PAYOUT SYSTEM (ENHANCED)
========================================================= */
app.post("/payout", (req, res) => {
  const { amount, destination } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({
      success: false,
      error: "Invalid payout",
    });
  }

  const payout = {
    id: "po_" + Date.now(),
    type: "payout",
    amount,
    destination,
    status: "processing",
    createdAt: new Date(),
  };

  transactions.push(payout);

  res.json({
    success: true,
    payout,
  });
});

/* =========================================================
   TRANSACTION LEDGER
========================================================= */
app.get("/transactions", (req, res) => {
  res.json({
    object: "list",
    count: transactions.length,
    data: transactions,
  });
});

/* =========================================================
   HEALTH CHECK
========================================================= */
app.get("/", (req, res) => {
  res.json({
    status: "STRIPE PRO v4 FINTECH CORE ONLINE",
    version: "v4",
    ai_risk_engine: "active",
    idempotency: "enabled",
  });
});

/* =========================================================
   START SERVER
========================================================= */
app.listen(PORT, () => {
  console.log(`🚀 STRIPE PRO v4 FINTECH RUNNING ON PORT ${PORT}`);
});