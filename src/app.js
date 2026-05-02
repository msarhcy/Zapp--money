import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import paymentsRoutes from "./routes/payments.routes.js";
import accountsRoutes from "./routes/accounts.routes.js";
import transactionsRoutes from "./api/routes/transactions.routes.js";
import systemRoutes from "./api/routes/system.routes.js";
import replayRoutes from "./api/routes/replay.routes.js";
import financialGateway from "./gateway/financialGateway.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || ["http://localhost:5173"], credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/v1/transactions", transactionsRoutes);
app.use("/api/v1/payments", paymentsRoutes);
app.use("/api/v1/accounts", accountsRoutes);
app.use("/api/v1/system", systemRoutes);
app.use("/api/v1/replay", replayRoutes);
app.use("/gateway", financialGateway);

app.use((err, req, res, next) => {
  console.error("🔥 SYSTEM ERROR:", err);
  res.status(500).json({ success: false, error: "INTERNAL_SERVER_ERROR", message: err.message });
});

app.use((req, res) => res.status(404).json({ success: false, error: "ROUTE_NOT_FOUND" }));

export default app;
