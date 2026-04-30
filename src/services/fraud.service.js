export function fraudScore(amount, velocity = 1) {
  let score = 0;

  if (amount > 10000) score += 0.4;
  if (amount > 50000) score += 0.3;
  if (velocity > 5) score += 0.3;

  return Math.min(score, 1);
}