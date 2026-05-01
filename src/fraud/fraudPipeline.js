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

  const finalScore = Math.max(0, Math.min((mlScore * 0.7) + (ruleDecision.score * 0.3), 1));
  const decision = makeFraudDecision({ ...features, amountDeviation: finalScore * 5 });

  eventBus.emit(EVENT_TYPES.FRAUD_SCORE_GENERATED, {
    transactionId: features.transactionId,
    entityId: features.entityId,
    risk: finalScore,
    riskLevel: decision.level,
    confidence: decision.confidence,
    features,
    mlScore,
    ruleScore: ruleDecision.score,
    modelSource,
    source: "fraud.pipeline",
  }, { transactionId: features.transactionId });

  eventBus.emit(EVENT_TYPES.FRAUD_DECISION_MADE, {
    transactionId: features.transactionId,
    entityId: features.entityId,
    decision: decision.level,
    risk: finalScore,
    confidence: decision.confidence,
    features,
    mlScore,
    ruleScore: ruleDecision.score,
    modelSource,
  }, { transactionId: features.transactionId });

  if (decision.level === "HIGH" || decision.level === "BLOCK") {
    eventBus.emit(EVENT_TYPES.FRAUD_ALERT_HIGH_RISK, {
      transactionId: features.transactionId,
      entityId: features.entityId,
      decision: decision.level,
      risk: finalScore,
      confidence: decision.confidence,
    }, { transactionId: features.transactionId });
  }

  return { features, decision, mlScore, ruleScore: ruleDecision.score, finalScore };
}
