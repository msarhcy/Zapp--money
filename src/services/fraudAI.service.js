import { db } from "../db/index.js";

/* =========================================================
   IN-MEMORY FAST CACHE (LOW LATENCY FRAUD LAYER)
========================================================= */
const localMemory = new Map();

/* =========================================================
   BASE RISK ENGINE (RULE + SIGNAL ENGINE)
========================================================= */
export function baseRisk(tx) {
  let risk = 0.1;

  // Amount risk curves (non-linear like Stripe Radar)
  if (tx.amount > 10000) risk += 0.25;
  if (tx.amount > 50000) risk += 0.35;
  if (tx.amount > 100000) risk += 0.2;

  // Velocity attack detection
  if (tx.velocity > 3) risk += 0.15;
  if (tx.velocity > 10) risk += 0.25;

  // Geographic risk signal
  if (tx.countryRisk) risk += Number(tx.countryRisk);

  return Math.min(risk, 1);
}

/* =========================================================
   HISTORICAL BEHAVIOR INTELLIGENCE LAYER
========================================================= */
async function getHistoricalRisk(entityId) {
  if (!entityId) return 0.1;

  // FAST CACHE FIRST (Stripe-style optimization)
  if (localMemory.has(entityId)) {
    return localMemory.get(entityId);
  }

  const result = await db.query(
    `
    SELECT 
      COALESCE(AVG(risk_score), 0.1) as avg_risk,
      COUNT(*) as total
    FROM fraud_memory
    WHERE entity_id = $1
    `,
    [entityId]
  );

  const row = result.rows[0];

  const score =
    row && row.total > 0
      ? Number(row.avg_risk)
      : 0.1;

  // cache result (speed boost)
  localMemory.set(entityId, score);

  return score;
}

/* =========================================================
   MAIN FRAUD SCORING ENGINE (RADAR v5 CORE)
========================================================= */
export async function fraudScore(tx) {
  const base = baseRisk(tx);
  const history = await getHistoricalRisk(tx.entityId);

  /* =========================================================
     ADAPTIVE WEIGHTING (SELF-LEARNING BEHAVIOR)
  ========================================================= */
  const baseWeight = history > 0.5 ? 0.5 : 0.65;
  const historyWeight = 1 - baseWeight;

  const finalScore =
    base * baseWeight + history * historyWeight;

  return Math.min(finalScore, 1);
}

/* =========================================================
   FRAUD FEEDBACK LOOP (SELF-LEARNING SYSTEM)
========================================================= */
export async function learnFraud(tx) {
  const score = tx.risk || 0;

  await db.query(
    `
    INSERT INTO fraud_memory (
      entity_id,
      risk_score,
      outcome,
      amount,
      velocity,
      country,
      created_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,NOW())
    `,
    [
      tx.entityId || "unknown",
      score,
      tx.outcome || "unknown",
      tx.amount || 0,
      tx.velocity || 1,
      tx.countryRisk || null,
    ]
  );

  // invalidate cache → forces learning refresh
  if (tx.entityId) {
    localMemory.delete(tx.entityId);
  }
}

/* =========================================================
   RISK CLASSIFIER (STRIPE RADAR STYLE LABELS)
========================================================= */
export function classifyRisk(score) {
  if (score < 0.25) return "LOW";
  if (score < 0.65) return "MEDIUM";
  return "HIGH";
}

/* =========================================================
   REAL-TIME RISK SIGNAL HELPER (OPTIONAL FOR WEBSOCKETS)
========================================================= */
export function riskSignal(score) {
  return {
    level: classifyRisk(score),
    block: score > 0.75,
    review: score >= 0.5 && score <= 0.75,
    allow: score < 0.5,
  };
}