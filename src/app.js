import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import paymentsRoutes from "./routes/payments.routes.js";
import transferRoutes from "./routes/transfer.routes.js";
import walletRoutes from "./routes/wallet.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import webhooksRoutes from "./routes/webhooks.routes.js";
import customersRoutes from "./routes/customers.routes.js";
import transactionsRoutes from "./api/routes/transactions.routes.js";
import systemRoutes from "./api/routes/system.routes.js";
import replayRoutes from "./api/routes/replay.routes.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: "*", credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(morgan("dev"));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: {
    success: false,
    error: "Too many requests - rate limit triggered",
  },
});

app.use(limiter);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/payments", paymentsRoutes);
app.use("/api/v1/transfer", transferRoutes);
app.use("/api/v1/wallet", walletRoutes);
app.use("/api/v1/ai", aiRoutes);
app.use("/api/v1/webhooks", webhooksRoutes);
app.use("/api/v1/customers", customersRoutes);
app.use("/api/v1/transactions", transactionsRoutes);
app.use("/api/v1/system", systemRoutes);
app.use("/api/v1/replay", replayRoutes);

app.get("/", (req, res) => {
  res.json({
    name: "Zapp Money Moves",
    status: "ONLINE",
  });
});

app.use((err, req, res, next) => {
  console.error("🔥 SYSTEM ERROR:", err);
  res.status(500).json({
    success: false,
    error: "INTERNAL_SERVER_ERROR",
    message: process.env.NODE_ENV === "production" ? "Something went wrong" : err.message,
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, error: "ROUTE_NOT_FOUND" });
});

export default app;
