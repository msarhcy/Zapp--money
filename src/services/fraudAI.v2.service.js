import { db } from "../db/index.js";

/* =========================================================
   IN-MEMORY FAST SIGNAL CACHE
========================================================= */
const memoryCache = new Map();

/* =========================================================
   CONFIG (TUNABLE LIKE STRIPE RADAR)
========================================================= */
const WEIGHTS = {
  amount: 0.25,
  velocity: 0.25,
  history: 0.3,
  anomaly: 0.2,
};

/* =========================================================
   BASE RISK SIGNALS
========================================================= */
function baseSignals(tx) {
  return {
    amountRisk:
      tx.amount > 10000 ? 0.3 :
      tx.amount > 50000 ? 0.6 : 0.1,

    velocityRisk:
      tx.velocity > 3 ? 0.2 :
      tx.velocity > 10 ? 0.5 : 0.05,

    countryRisk: tx.countryRisk || 0,
  };
}

/* =========================================================
   VELOCITY DETECTOR (NEW v2 FEATURE)
========================================================= */
async function getVelocity(entityId) {
  const result = await db.query(
    `
    SELECT COUNT(*) as count
    FROM fraud_memory
    WHERE entity_id = $1
    AND created_at > NOW() - INTERVAL '10 minutes'
    `,
    [entityId]
  );

  return Number(result.rows[0]?.count || 0);
}

/* =========================================================
   BEHAVIOR HISTORY SCORE (WEIGHTED RECENCY)
========================================================= */
async function getHistoryScore(entityId) {
  if (memoryCache.has(entityId)) {
    return memoryCache.get(entityId);
  }

  const result = await db.query(
    `
    SELECT 
      AVG(risk_score) as avg_risk,
      COUNT(*) as total
    FROM fraud_memory
    WHERE entity_id = $1
    `,
    [entityId]
  );

  const row = result.rows[0];

  const score =
    row?.total > 0 ? Number(row.avg_risk) : 0.1;

  memoryCache.set(entityId, score);

  return score;
}

/* =========================================================
   ANOMALY DETECTION (NEW v2 CORE)
========================================================= */
function anomalyScore(tx, velocity) {
  let score = 0;

  if (tx.amount > 20000 && velocity > 5) score += 0.4;
  if (tx.amount > 50000 && velocity > 2) score += 0.5;

  if (tx.countryRisk > 0.5) score += 0.3;

  return Math.min(score, 1);
}

/* =========================================================
   MAIN FRAUD SCORE ENGINE (RADAR v2)
========================================================= */
export async function fraudScore(tx) {
  const entityId = tx.entityId || "unknown";

  const signals = baseSignals(tx);

  const velocity = await getVelocity(entityId);
  const history = await getHistoryScore(entityId);
  const anomaly = anomalyScore(tx, velocity);

  /* =========================================================
     COMBINED AI SCORE (MULTI-SIGNAL FUSION)
  ========================================================= */
  const score =
    signals.amountRisk * WEIGHTS.amount +
    signals.velocityRisk * WEIGHTS.velocity +
    history * WEIGHTS.history +
    anomaly * WEIGHTS.anomaly;

  return Math.min(score, 1);
}

/* =========================================================
   SELF-LEARNING MEMORY SYSTEM
========================================================= */
export async function learnFraud(tx) {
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
      tx.risk || 0,
      tx.outcome || "unknown",
      tx.amount,
      tx.velocity || 1,
      tx.countryRisk || null,
    ]
  );

  memoryCache.delete(tx.entityId);
}

/* =========================================================
   RISK CLASSIFICATION (RADAR STYLE)
========================================================= */
export function classifyRisk(score) {
  if (score < 0.25) return "LOW";
  if (score < 0.6) return "MEDIUM";
  return "HIGH";
}

/* =========================================================
   REAL-TIME DECISION HELPER
========================================================= */
export function fraudDecision(score) {
  return {
    block: score > 0.8,
    review: score >= 0.5 && score <= 0.8,
    allow: score < 0.5,
  };
}