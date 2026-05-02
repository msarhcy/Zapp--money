import app from "./app.js";
import http from "http";

import customerRoutes from "./routes/customers.routes.js";
import paymentRoutes from "./routes/payments.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import webhookRoutes from "./routes/webhooks.routes.js";

import { initSocket } from "./realtime/socket.server.js";
import { initStreamProcessor } from "./stream/streamProcessor.js";
import { initTrainingDataCollector } from "./ml/trainingDataCollector.js";
import { startMlRetrainWorker } from "./workers/mlRetrainWorker.js";
import { initBrainOrchestrator } from "./brain/brainOrchestrator.js";
import { initDecisionAuditor } from "./brain/decisionAuditor.js";
import { initTreasuryEngine } from "./liquidity/treasuryEngine.js";
import { initKillSwitch } from "./governance/killSwitch.js";
import { initMeshOrchestrator } from "./mesh/meshOrchestrator.js";
import { initTreasuryBrain } from "./treasury/treasuryBrain.js";
import { initSettlementScheduler } from "./settlement/settlementScheduler.js";
import { settlementWorkerPool } from "./settlement/runtime.js";
import { selfHealingSystem } from "./selfHealingSystem.js";

/* =========================================================
   CONFIG
========================================================= */
const PORT = process.env.PORT || 3000;

/* =========================================================
   CREATE HTTP SERVER (REQUIRED FOR SOCKET.IO)
========================================================= */
const server = http.createServer(app);

/* =========================================================
   INIT REAL-TIME SOCKET ENGINE
========================================================= */
initSocket(server); // ✅ no assignment needed
initStreamProcessor();
initTrainingDataCollector();
startMlRetrainWorker();
initBrainOrchestrator();
initDecisionAuditor();
initTreasuryEngine();
initKillSwitch();
initMeshOrchestrator();
initTreasuryBrain();
initSettlementScheduler();
await settlementWorkerPool.start();
selfHealingSystem.start();

/* =========================================================
   ROUTES (ORDER MATTERS)
========================================================= */
app.use("/customers", customerRoutes);
app.use("/payments", paymentRoutes);
app.use("/ai", aiRoutes);
app.use("/webhooks", webhookRoutes);

/* =========================================================
   HEALTH CHECK
========================================================= */
app.get("/", (req, res) => {
  res.json({
    status: "STRIPE PRO v5 FINTECH CORE ONLINE",
    architecture: "modular + AI + ledger + realtime",
    services: {
      customers: "active",
      payments: "active",
      ai: "active",
      webhooks: "active",
      realtime: "active",
    },
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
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
   GLOBAL ERROR HANDLER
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
   START SERVER (ONLY ONCE)
========================================================= */
server.listen(PORT, () => {
  console.log("\n🚀 ================================");
  console.log(`🚀 STRIPE PRO v5 RUNNING ON PORT ${PORT}`);
  console.log("⚡ REAL-TIME SOCKET ENGINE: ACTIVE");
  console.log("🧠 FRAUD AI ENGINE: ACTIVE");
  console.log("🏦 LEDGER SYSTEM: READY");
  console.log("==================================\n");
});

process.on("SIGINT", async () => {
  selfHealingSystem.stop();
  await settlementWorkerPool.stop();
  process.exit(0);
});
