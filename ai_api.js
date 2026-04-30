import express from "express";
import { spawn } from "child_process";

const app = express();
app.use(express.json());

app.post("/score-route", (req, res) => {
  const { cost, speed, reliability, liquidity } = req.body;

  const py = spawn("python3", [
    "ai_engine_runner.py",
    cost,
    speed,
    reliability,
    liquidity
  ]);

  let data = "";

  py.stdout.on("data", (chunk) => {
    data += chunk.toString();
  });

  py.stderr.on("data", (err) => {
    console.error("Python error:", err.toString());
  });

  py.on("close", () => {
    res.json({ score: parseFloat(data) });
  });
});

app.listen(4000, () => {
  console.log("🧠 AI Engine running on port 4000");
});