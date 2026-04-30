const intelligence = require("./intelligence.service");

/**
 * ==========================================
 * FRAUD INTELLIGENCE ENGINE v2
 * ==========================================
 */
exports.fraudCheck = async (amount, senderBalance, context = {}) => {
  let risk = 0;

  // Basic validation layer
  if (!amount || amount <= 0) risk += 1;

  // Balance pressure risk
  if (senderBalance && amount > senderBalance * 0.5) risk += 0.4;

  // High-value anomaly detection
  if (amount > 10000) risk += 0.3;

  // Velocity / behavioral hooks (future AI plug-in)
  if (context.txCountLast5Min && context.txCountLast5Min > 5) {
    risk += 0.3;
  }

  // Intelligence layer hook (AI-ready extension)
  if (intelligence?.scoreTransaction) {
    const aiScore = await intelligence.scoreTransaction({
      amount,
      senderBalance,
      context
    });

    // AI contributes up to 0.4 risk weight
    risk += (aiScore?.risk || 0) * 0.4;
  }

  // Clamp risk between 0 and 1
  risk = Math.min(1, risk);

  return {
    risk,
    action:
      risk > 0.8 ? "BLOCK" :
      risk > 0.5 ? "REVIEW" :
      "ALLOW"
  };
};


/**
 * ==========================================
 * FX ENGINE v2 (GLOBAL READY)
 * ==========================================
 */
exports.fxConvert = (amount, from, to) => {
  const rates = {
    // fiat
    "ZAR_USD": 0.054,
    "USD_ZAR": 18.5,

    // crypto placeholder (future extension)
    "USD_BTC": 0.000023,
    "BTC_USD": 43000
  };

  const key = `${from}_${to}`;
  const reverseKey = `${to}_${from}`;

  let rate = rates[key];

  // fallback reverse logic if missing pair
  if (!rate && rates[reverseKey]) {
    rate = 1 / rates[reverseKey];
  }

  // absolute fallback (no conversion)
  if (!rate) rate = 1;

  return {
    convertedAmount: amount * rate,
    rate,
    pair: key
  };
};