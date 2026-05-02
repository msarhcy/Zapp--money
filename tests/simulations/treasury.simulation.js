import { getTreasuryState, updateTreasury } from "../../src/treasury/treasuryState.js";
import { runTreasuryControlCycle } from "../../src/treasury/treasuryController.js";
import { canExecutePayment } from "../../src/treasury/liquidityEngine.js";

async function run() {
  let failedLiquidity = 0; let survived = 0; let recovered = 0;
  const start = Date.now();

  for (let i = 0; i < 250; i += 1) {
    const amount = Math.floor(Math.random() * 35000) + 100;
    const provider = ["BANK_TRANSFER", "CARD", "MOBILE_MONEY", "CRYPTO"][i % 4];
    const region = ["ZA", "US", "EU"][i % 3];

    updateTreasury((s) => ({ ...s, availableBalance: Math.max(0, s.availableBalance - Math.floor(Math.random() * 5000)) }));
    const c = canExecutePayment({ amount, provider, region });
    if (!c.ok) {
      failedLiquidity += 1;
      const cycle = await runTreasuryControlCycle({ recentVolume: amount * 20, providerOutage: Math.random() < 0.1, fraudWave: Math.random() < 0.08 });
      if (cycle.rebalance?.ok) recovered += 1;
    } else survived += 1;
  }

  const final = getTreasuryState();
  console.log(JSON.stringify({
    systemSurvivalRate: survived / 250,
    failedPaymentsDueToLiquidity: failedLiquidity,
    recoverySpeedMs: (Date.now() - start) / Math.max(1, recovered),
    finalAvailableBalance: final.availableBalance,
  }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
