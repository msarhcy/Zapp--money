import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

/* =========================================================
   OPTIONAL API LAYER (SAFE IMPORTS)
   - Won't crash if files are missing
========================================================= */

let transactionsRoutes, systemRoutes, replayRoutes;

try {
  transactionsRoutes = (await import("./api/routes/transactions.routes.js")).default;
} catch (e) {
  console.warn("⚠️ transactions.routes.js not found");
}

try {
  systemRoutes = (await import("./api/routes/system.routes.js")).default;
} catch (e) {
  console.warn("⚠️ system.routes.js not found");
}

try {
  replayRoutes = (await import("./api/routes/replay.routes.js")).default;
} catch (e) {
  console.warn("⚠️ replay.routes.js not found");
}

/* =========================================================
   LEGACY ROUTES (CURRENT SYSTEM)
========================================================= */
import paymentsRoutes from "./routes/payments.routes.js";
import transferRoutes from "./routes/transfer.routes.js";
import walletRoutes from "./routes/wallet.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import webhooksRoutes from "./routes/webhooks.routes.js";
import customersRoutes from "./routes/customers.routes.js";

/* =========================================================
   APP INIT
========================================================= */
const app = express();

/* =========================================================
   SECURITY + MIDDLEWARE
========================================================= */
app.use(helmet());

app.use(
  cors({
    origin: "*", // tighten later in production
    credentials: true,
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(morgan("dev"));

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: {
    success: false,
    error: "RATE_LIMIT_EXCEEDED",
  },
});

app.use(limiter);

/* =========================================================
   HEALTH CHECK
========================================================= */
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "zapp-money-backend",
  });
});

/* =========================================================
   LEGACY API ROUTES (STABLE SYSTEM)
========================================================= */
app.use("/api/v1/payments", paymentsRoutes);
app.use("/api/v1/transfer", transferRoutes);
app.use("/api/v1/wallet", walletRoutes);
app.use("/api/v1/ai", aiRoutes);
app.use("/api/v1/webhooks", webhooksRoutes);
app.use("/api/v1/customers", customersRoutes);

/* =========================================================
   NEW API LAYER (IF PRESENT)
========================================================= */
if (transactionsRoutes)
  app.use("/api/v1/transactions", transactionsRoutes);

if (systemRoutes)
  app.use("/api/v1/system", systemRoutes);

if (replayRoutes)
  app.use("/api/v1/replay", replayRoutes);

/* =========================================================
   ROOT
========================================================= */
app.get("/", (req, res) => {
  res.json({
    name: "Zapp Money OS",
    status: "ONLINE",
    apiLayer: Boolean(transactionsRoutes && systemRoutes),
  });
});

/* =========================================================
   ERROR HANDLING
========================================================= */
app.use((err, req, res, next) => {
  console.error("🔥 SYSTEM ERROR:", err);

  res.status(500).json({
    success: false,
    error: "INTERNAL_SERVER_ERROR",
    message:
      process.env.NODE_ENV === "production"
        ? "Something went wrong"
        : err.message,
  });
});

/* =========================================================
   404 HANDLER
========================================================= */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "ROUTE_NOT_FOUND",
  });
});

/* =========================================================
   EXPORT
========================================================= */
export default app;
