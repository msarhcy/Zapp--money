export function scoreValidators(validators = []) {
  return validators.map((v) => {
    const reliability = Number(v.reliability || 0);
    const fraudAccuracy = Number(v.fraudAccuracy || 0);
    const uptime = Number(v.uptime || 0);
    const score = Math.max(0, Math.min(1, (0.5 * reliability) + (0.3 * fraudAccuracy) + (0.2 * uptime)));
    const adjustedWeight = Number(v.baseWeight || 1) * (0.5 + score);
    return { ...v, score, adjustedWeight };
  });
}
