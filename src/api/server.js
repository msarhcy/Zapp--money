import dotenv from "dotenv";
import express from "express";
import cors from "cors";

import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { settlementWorkerPool } from "../settlement/runtime.js";
import { selfHealingSystem } from "../selfHealingSystem.js";

import systemRoutes from "./routes/system.route.js";
import transactionRoutes from "./routes/transactions.route.js";
import settlementRoutes from "./routes/settlement.route.js";
import controlRoutes from "./routes/control.route.js";
import replayRoutes from "./routes/replay.route.js";

import { requestTracing } from "./middleware/requestTracing.js";
import { authJwt } from "./middleware/authJwt.js";
import { apiRateLimiter } from "./middleware/rateLimiter.js";
import { safetyGuard } from "./middleware/safetyGuard.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : ["http://localhost:5173"];

app.use(express.json({ limit: "1mb" }));
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(requestTracing);
app.use(apiRateLimiter);
app.use(authJwt);
app.use(safetyGuard);

app.use("/api/v1/system", systemRoutes);
app.use("/api/v1/transactions", transactionRoutes);
app.use("/api/v1/settlement", settlementRoutes);
app.use("/api/v1/control", controlRoutes);
app.use("/api/v1/replay", replayRoutes);

app.use((err, req, res, next) => {
  console.error(JSON.stringify({ level: "error", requestId: req.requestId, msg: "api_error", error: err.message }));
  res.status(500).json({ success: false, error: "INTERNAL_SERVER_ERROR", requestId: req.requestId });
});

async function bootstrap() {
  await db.query("SELECT 1");
  console.log(JSON.stringify({ level: "info", msg: "DB connected" }));

  eventBus.emit("SYSTEM_BOOT", { at: new Date().toISOString() });

  await settlementWorkerPool.start();
  console.log(JSON.stringify({ level: "info", msg: "Workers started", workers: settlementWorkerPool.workers.length }));

  selfHealingSystem.start();

  const server = app.listen(PORT, () => {
    console.log(JSON.stringify({ level: "info", msg: "API ready", port: PORT }));
  });

  process.on("SIGINT", async () => {
    selfHealingSystem.stop();
    await settlementWorkerPool.stop();
    server.close(() => process.exit(0));
  });
}

if (process.env.NODE_ENV !== "test") bootstrap().catch((error) => {
  console.error(JSON.stringify({ level: "fatal", msg: "startup_failed", error: error.message }));
  process.exit(1);
});

export default app;
