exports.fraudCheck = async (amount, senderBalance) => {
  let risk = 0;

  if (amount > senderBalance * 0.5) risk += 0.4;
  if (amount > 10000) risk += 0.3;
  if (amount <= 0) risk += 1;

  return {
    risk,
    action:
      risk > 0.8 ? "BLOCK" :
      risk > 0.5 ? "REVIEW" :
      "ALLOW"
  };
};

// simple FX engine (v1 mock)
exports.fxConvert = (amount, from, to) => {
  const rates = {
    "ZAR_USD": 0.054,
    "USD_ZAR": 18.5
  };

  const key = `${from}_${to}`;
  const rate = rates[key] || 1;

  return {
    convertedAmount: amount * rate,
    rate
  };
};