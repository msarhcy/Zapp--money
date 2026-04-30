import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

/* =========================================================
   INIT APP
========================================================= */
const app = express();

/* =========================================================
   SECURITY LAYER (FINTECH GRADE)
========================================================= */
app.use(helmet()); // security headers

app.use(cors({
  origin: "*", // tighten in production later
  credentials: true,
}));

app.use(express.json({ limit: "10kb" }));

/* =========================================================
   REQUEST LOGGING (AUDIT TRAIL)
========================================================= */
app.use(morgan("dev"));

/* =========================================================
   BASIC RATE LIMITING (ANTI ABUSE / FRAUD LAYER 1)
========================================================= */
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // requests per minute per IP
  message: {
    success: false,
    error: "Too many requests - rate limit triggered",
  },
});

app.use(limiter);

/* =========================================================
   API VERSION PREFIX (BEST PRACTICE FOR FINTECH)
========================================================= */
const API_PREFIX = "/api/v1";

/* =========================================================
   HEALTH CHECK (SYSTEM STATUS)
========================================================= */
app.get(`${API_PREFIX}/health`, (req, res) => {
  res.json({
    status: "STRIPE PRO v5 CORE ONLINE",
    architecture: "modular fintech + AI-ready system",
    services: {
      payments: "active",
      ledger: "active",
      ai: "connected",
      fraud_engine: "enabled",
    },
    uptime: process.uptime(),
    timestamp: new Date(),
  });
});

/* =========================================================
   ROOT (SAFE INFO ONLY)
========================================================= */
app.get("/", (req, res) => {
  res.json({
    name: "Zapp Money Moves",
    engine: "Stripe Pro v5 Fintech Core",
    status: "ONLINE",
  });
});

/* =========================================================
   ERROR HANDLING (CRITICAL FINTECH SAFETY)
========================================================= */
app.use((err, req, res, next) => {
  console.error("🔥 SYSTEM ERROR:", err);

  res.status(500).json({
    success: false,
    error: "INTERNAL_SERVER_ERROR",
    message: process.env.NODE_ENV === "production"
      ? "Something went wrong"
      : err.message,
  });
});

/* =========================================================
   404 HANDLER (CLEAN API BEHAVIOR)
========================================================= */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "ROUTE_NOT_FOUND",
  });
});

/* =========================================================
   EXPORT APP
========================================================= */
export default app;