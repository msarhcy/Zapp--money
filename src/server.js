import http from "http";
import app from "./app.js";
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

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

initSocket(server);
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

server.listen(PORT, () => {
  console.log(`API server running on ${PORT}`);
});

process.on("SIGINT", async () => {
  selfHealingSystem.stop();
  await settlementWorkerPool.stop();
  process.exit(0);
});
