import express from "express";
import { requireAuth } from "./middleware/auth.js";
import { rateLimiter } from "./middleware/rateLimiter.js";
import { auditLogger } from "./middleware/auditLogger.js";
import { transactionsRoutes } from "./routes/transactions.routes.js";
import { systemRoutes } from "./routes/system.routes.js";
import { controlRoutes } from "./routes/control.routes.js";
import { settlementRoutes } from "./routes/settlement.routes.js";
import { replayRoutes } from "./routes/replay.routes.js";
import { accountsRoutes } from "./routes/accounts.routes.js";
import { metrics } from "../observability/metrics.js";
import { eventBus } from "../events/eventBus.js";

export function createApiServer(deps) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.traceId = req.headers["x-trace-id"] || `api_${Date.now()}`; next(); });
  app.use(requireAuth);
  app.use(rateLimiter({ windowMs: 1000, limit: 30 }));
  app.use(auditLogger((req) => `${req.method} ${req.path}`));

  app.use("/transactions", transactionsRoutes(deps));
  app.use("/system", systemRoutes());
  app.use("/settlement", settlementRoutes());
  app.use("/replay", replayRoutes(deps));
  app.use("/control", controlRoutes(deps));
  app.use("/accounts", accountsRoutes());

  app.get("/metrics", (_req, res) => res.json(metrics.snapshot()));
  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.get("/traces/:traceId", (req, res) => res.json({ traceId: req.params.traceId, status: "available_via_event_stream" }));
  app.get("/events/stream", (_req, res) => { res.json({ message: "Use eventBus subscriptions" }); });

  eventBus.emit("API_SERVER_READY", { timestamp: new Date().toISOString() });
  return app;
}
