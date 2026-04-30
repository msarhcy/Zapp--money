import { db } from "../db/index.js";

/* =========================================================
   RULE ENGINE (FAST KILL SWITCH)
========================================================= */
function ruleScore({ amount, velocity, countryRisk }) {
  let risk = 0;

  if (amount > 100000) risk += 0.5;
  if (velocity > 10) risk += 0.3;
  if (countryRisk > 0.5) risk += 0.4;

  return Math.min(risk, 1);
}

/* =========================================================
   SIMPLE ML MODEL (STARTER VERSION)
   (Replace later with real TensorFlow / Python service)
========================================================= */
function mlScore(features) {
  const {
    amount,
    velocity,
    pastFraudRate,
    deviceRisk
  } = features;

  let score =
    (amount > 50000 ? 0.3 : 0.1) +
    velocity * 0.2 +
    pastFraudRate * 0.3 +
    deviceRisk * 0.2;

  return Math.min(score, 1);
}

/* =========================================================
   MAIN FRAUD ENGINE (RADAR CORE)
========================================================= */
export async function fraudBrain(input) {
  const {
    customer_id,
    amount,
    country = "US",
    velocity = 1,
    device_fingerprint = "unknown"
  } = input;

  /* -------------------------
     1. Get historical behavior
  -------------------------- */
  const history = await db.query(
    `SELECT * FROM fraud_events WHERE customer_id = $1`,
    [customer_id]
  );

  const pastFrauds = history.rows.filter(r => r.is_fraud).length;
  const pastFraudRate =
    history.rows.length > 0
      ? pastFrauds / history.rows.length
      : 0;

  /* -------------------------
     2. Country risk map
  -------------------------- */
  const countryRiskMap = {
    US: 0.1,
    UK: 0.1,
    NG: 0.6,
    RU: 0.7,
    CN: 0.4
  };

  const countryRisk = countryRiskMap[country] || 0.2;

  /* -------------------------
     3. DEVICE RISK (basic)
  -------------------------- */
  const deviceRisk =
    device_fingerprint === "unknown" ? 0.3 : 0.1;

  /* -------------------------
     4. RULE ENGINE
  -------------------------- */
  const rule = ruleScore({ amount, velocity, countryRisk });

  /* -------------------------
     5. ML ENGINE
  -------------------------- */
  const ml = mlScore({
    amount,
    velocity,
    pastFraudRate,
    deviceRisk
  });

  /* -------------------------
     6. FINAL COMBINED SCORE
  -------------------------- */
  const finalScore =
    rule * 0.5 + ml * 0.5;

  const isFraud = finalScore > 0.65;

  /* -------------------------
     7. STORE MEMORY (SELF-LEARNING)
  -------------------------- */
  await db.query(
    `INSERT INTO fraud_events (
      customer_id,
      amount,
      country,
      velocity,
      device_fingerprint,
      risk_score,
      is_fraud
    ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      customer_id,
      amount,
      country,
      velocity,
      device_fingerprint,
      finalScore,
      isFraud
    ]
  );

  return {
    risk_score: finalScore,
    is_fraud: isFraud,
    breakdown: {
      rule,
      ml,
      pastFraudRate,
      countryRisk
    }
  };
}