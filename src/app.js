import express from "express";
import cors from "cors";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

const app = express();

/* =========================================================
   SAFE IMPORTS (NO CRASH ON MISSING DEPENDENCIES)
========================================================= */
let helmet;
try {
  helmet = (await import("helmet")).default;
} catch (e) {
  console.warn("⚠️ helmet not installed - security headers disabled");
}

/* =========================================================
   OPTIONAL ROUTE LOADING (SAFE FALLBACKS)
========================================================= */
async function safeImport(path, name) {
  try {
    return (await import(path)).default;
  } catch (e) {
    console.warn(`⚠️ Missing route: ${name} (${path})`);
    return null;
  }
}

/* =========================================================
   MIDDLEWARE CORE (ALWAYS SAFE)
========================================================= */
if (helmet) app.use(helmet());

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || ["http://localhost:5173"],
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));

/* =========================================================
   HEALTH CHECK (ALWAYS AVAILABLE)
========================================================= */
app.get("/health", (req, res) =>
  res.json({
    status: "ok",
    mode: process.env.NODE_ENV || "dev",
    timestamp: Date.now(),
  })
);

/* =========================================================
   ROUTES (SAFE BOOT STRATEGY)
========================================================= */
const paymentsRoutes = await safeImport("./routes/payments.routes.js", "payments");
const accountsRoutes = await safeImport("./routes/accounts.routes.js", "accounts");
const transactionsRoutes = await safeImport("./api/routes/transactions.routes.js", "transactions");
const systemRoutes = await safeImport("./api/routes/system.routes.js", "system");
const replayRoutes = await safeImport("./api/routes/replay.routes.js", "replay");

if (transactionsRoutes) app.use("/api/v1/transactions", transactionsRoutes);
if (paymentsRoutes) app.use("/api/v1/payments", paymentsRoutes);
if (accountsRoutes) app.use("/api/v1/accounts", accountsRoutes);
if (systemRoutes) app.use("/api/v1/system", systemRoutes);
if (replayRoutes) app.use("/api/v1/replay", replayRoutes);

/* =========================================================
   ERROR HANDLING (NON-CRASH SAFE)
========================================================= */
app.use((err, req, res, next) => {
  console.error("🔥 SYSTEM ERROR:", err);

  res.status(500).json({
    success: false,
    error: "INTERNAL_SERVER_ERROR",
    message: err?.message || "Unknown error",
  });
});

/* =========================================================
   404 HANDLER
========================================================= */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "ROUTE_NOT_FOUND",
    path: req.path,
  });
});

export default app;
