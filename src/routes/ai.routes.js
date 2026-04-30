import express from "express";

const router = express.Router();

router.post("/ai-score", (req, res) => {
  const { amount, speed, liquidity } = req.body;

  const score =
    (amount > 10000 ? 0.4 : 0.1) +
    speed * 0.3 +
    liquidity * 0.3;

  res.json({
    score: Math.min(score, 1),
    engine: "v5-ai-core",
  });
});

export default router;