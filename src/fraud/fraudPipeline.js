import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { extractFraudFeatures } from "./featureExtractor.js";
import { makeFraudDecision } from "./fraudDecisionEngine.js";
import { modelService } from "../ml/modelService.js";

export async function runFraudPipeline(eventPacket) {
  const features = extractFraudFeatures(eventPacket);

  const ruleDecision = makeFraudDecision(features);

  let mlScore = ruleDecision.score;
  let modelSource = "heuristic";

  try {
    const prediction = await modelService.predict(features);
    mlScore = Number(prediction.score || mlScore);
    modelSource = prediction.source || modelSource;
  } catch (error) {
    console.error("model predict fallback", error.message);
  }

  const finalScore =
    Math.max(
      0,
      Math.min((mlScore * 0.7) + (ruleDecision.score * 0.3), 1)
    );

  const decision = makeFraudDecision({
    ...features,
    amountDeviation: finalScore * 5,
  });

  /* =========================================================
     FRAUD RESULT OBJECT (SOURCE OF TRUTH)
  ========================================================= */
  const fraudResult = {
    transactionId: features.transactionId,
    entityId: features.entityId,
    risk: finalScore,
    riskLevel: decision.level,
    confidence: decision.confidence,
    mlScore,
    ruleScore: ruleDecision.score,
    modelSource,
  };

  /* =========================================================
     INTELLIGENCE EVENTS (OBSERVATION LAYER)
  ========================================================= */
  eventBus.emit(
    EVENT_TYPES.FRAUD_SCORE_GENERATED,
    {
      ...fraudResult,
      source: "fraud.pipeline",
    },
    { transactionId: features.transactionId }
  );

  eventBus.emit(
    EVENT_TYPES.FRAUD_DECISION_MADE,
    fraudResult,
    { transactionId: features.transactionId }
  );

  /* =========================================================
     ENFORCEMENT LAYER (CRITICAL FIX)
  ========================================================= */

  if (finalScore >= 0.85) {
    eventBus.emit(
      EVENT_TYPES.FRAUD_BLOCK_TRANSACTION,
      {
        ...fraudResult,
        action: "BLOCK",
        reason: "HIGH_RISK_SCORE",
      },
      { transactionId: features.transactionId }
    );
  }

  if (finalScore >= 0.65 && finalScore < 0.85) {
    eventBus.emit(
      EVENT_TYPES.FRAUD_REVIEW_REQUIRED,
      {
        ...fraudResult,
        action: "REVIEW",
      },
      { transactionId: features.transactionId }
    );
  }

  if (finalScore >= 0.4 && finalScore < 0.65) {
    eventBus.emit(
      EVENT_TYPES.FRAUD_THROTTLE_RECOMMENDED,
      {
        ...fraudResult,
        action: "THROTTLE",
      },
      { transactionId: features.transactionId }
    );
  }

  /* =========================================================
     HIGH RISK ALERT (KEEP)
  ========================================================= */
  if (decision.level === "HIGH" || decision.level === "BLOCK") {
    eventBus.emit(
      EVENT_TYPES.FRAUD_ALERT_HIGH_RISK,
      {
        ...fraudResult,
      },
      { transactionId: features.transactionId }
    );
  }

  return {
    features,
    decision,
    finalScore,
    enforcement:
      finalScore >= 0.85
        ? "BLOCK"
        : finalScore >= 0.65
        ? "REVIEW"
        : finalScore >= 0.4
        ? "THROTTLE"
        : "ALLOW",
  };
}