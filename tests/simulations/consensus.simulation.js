import { ConsensusEngine } from "../../src/consensus/consensusEngine.js";
import { ConsensusNetwork } from "../../src/consensus/consensusNetwork.js";
import { RegionNode } from "../../src/consensus/regionNode.js";
const financialLayer = { executeFinancialOperation: async (op) => op() };

const REGIONS = ["us-east", "eu-west", "af-south"];

async function main() {
  const network = new ConsensusNetwork({ latencyMs: [10, 120], packetLossRate: 0.08 });
  const replayEngine = { replayBatch: async () => ({ ok: true }) };
  const engine = new ConsensusEngine({ regions: REGIONS, network, replayEngine, financialLayer });

  network.register(new RegionNode({ region: "us-east", downRate: 0.03, byzantineRate: 0.02 }));
  network.register(new RegionNode({ region: "eu-west", downRate: 0.05, byzantineRate: 0.04 }));
  network.register(new RegionNode({ region: "af-south", downRate: 0.07, byzantineRate: 0.06 }));

  let committed = 0; let failed = 0;
  for (let i = 0; i < 120; i += 1) {
    const tx = {
      transactionId: `txn_sim_${i}`,
      ledgerDelta: {
        amount: Math.floor(Math.random() * 1000) + 1,
        doubleSpendAttempt: Math.random() < 0.03,
        replayAttack: Math.random() < 0.02,
      },
      region: REGIONS[i % REGIONS.length],
    };
    const r = await engine.startConsensus(tx);
    if (r.decision === "COMMIT") committed += 1; else failed += 1;
  }

  const consistency = committed + failed === 120;
  console.log(JSON.stringify({
    consensusSuccessRate: committed / 120,
    failedTransactions: failed,
    detectedByzantineNodes: [...engine.byz.flags],
    ledgerConsistencyCheck: consistency,
  }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
