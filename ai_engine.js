import express from "express";

const app = express();
app.use(express.json());

/* =========================
   AI ROUTE SCORING v3 (NODE ONLY)
========================= */
function scoreRoute(cost, speed, reliability, liquidity) {
  let score = 0;

  // financial intelligence weighting
  score += speed * 0.35;
  score += reliability * 0.35;
  score += liquidity * 0.2;
  score -= cost * 0.4;

  // clamp between 0 and 1
  return Math.max(0, Math.min(1, score));
}

/* =========================
   AI API ENDPOINT
========================= */
app.post("/score-route", (req, res) => {
  const { cost, speed, reliability, liquidity } = req.body;

  const score = scoreRoute(cost, speed, reliability, liquidity);

  res.json({
    score,
    engine: "AI v3 Node Engine",
  });
});

/* =========================
   FRAUD DETECTION v3
========================= */
app.post("/fraud", (req, res) => {
  const { amount, velocity = 1 } = req.body;

  let risk = 0;

  if (amount > 50000) risk += 0.4;
  if (amount > 100000) risk += 0.3;
  if (velocity > 3) risk += 0.3;

  const flagged = risk > 0.6;

  res.json({
    risk,
    flagged,
  });
});

app.listen(4000, () => {
  console.log("🚀 AI ENGINE v3 RUNNING ON PORT 4000");
});