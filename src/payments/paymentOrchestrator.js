import { eventBus } from "../events/eventBus.js";
import { evaluatePolicy } from "../controlPlane/policyEngine.js";
import { blockIfViolation } from "../controlPlane/invariantGuard.js";
import { executeFinancialOperation } from "../finance/financialConsistencyLayer.js";
import { metrics } from "../observability/metrics.js";
import { logger } from "../observability/logger.js";
import { pickProvider } from "./routingEngine.js";
import { mapExternalTransaction } from "./externalSettlementBridge.js";
import { canExecutePayment } from "../treasury/liquidityEngine.js";
import { runTreasuryControlCycle } from "../treasury/treasuryController.js";
import * as bank from "./adapters/bankAdapter.js";
import * as card from "./adapters/cardAdapter.js";
import * as momo from "./adapters/mobileMoneyAdapter.js";
import * as crypto from "./adapters/cryptoAdapter.js";

const adapterByProvider = { BANK_A: bank, CARD_X: card, MOMO_Z: momo, CRYPTO_Q: crypto };

export async function initiatePayment({ type, amount, currency, fromAccountId, toExternal, metadata = {}, region = "global", internalTxId }) {
  const start = Date.now();
  const policy = evaluatePolicy("SETTLEMENT_EXECUTE", { ledgerImbalance: false, splitBrain: false, systemMode: "NORMAL" });
  if (!policy.allowed) throw new Error("BLOCKED_BY_POLICY");
  await blockIfViolation();

  const route = pickProvider({ type, region, amount });
  const liq = canExecutePayment({ amount, provider: type, region: region === "global" ? "US" : region });
  if (!liq.ok) {
    metrics.inc("liquidity_failures_total");
    await runTreasuryControlCycle({ recentVolume: amount, providerOutage: false, fraudWave: false });
    throw new Error("LIQUIDITY_BLOCK");
  }
  const adapter = adapterByProvider[route.provider];
  const payload = { type, amount, currency, fromAccountId, toExternal, metadata, internalTxId };

  metrics.inc("payments_total", 1, { provider: route.provider });
  eventBus.emit("PAYMENT_INITIATED", { internalTxId, provider: route.provider, amount, currency });

  const result = await executeFinancialOperation(async () => adapter.processPayment(payload), {
    operationKey: `external_payment:${internalTxId}:${route.provider}`,
    transactionId: internalTxId,
    action: "external_payment_initiate",
  });

  if (!result.ok) {
    metrics.inc("payments_failed_total", 1, { provider: route.provider });
    eventBus.emit("PAYMENT_FAILED", { internalTxId, provider: route.provider, reason: result.reason });
    logger.error("PAYMENT_FAILED", { provider: route.provider, internalTxId, reason: result.reason });
    throw new Error(result.reason);
  }

  await mapExternalTransaction({ internalTxId, provider: route.provider, externalRef: result.externalId, status: result.status });
  metrics.observe("payments_latency_ms", Date.now() - start, { provider: route.provider });
  eventBus.emit("PAYMENT_SUCCESS", { internalTxId, provider: route.provider, externalRef: result.externalId, status: result.status });
  logger.info("PAYMENT_SUCCESS", { provider: route.provider, internalTxId, externalRef: result.externalId });

  return { ...result, provider: route.provider, confidence: route.confidence };
}
