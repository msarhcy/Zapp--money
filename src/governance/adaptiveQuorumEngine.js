export function adaptiveQuorumThreshold({ systemLoad = 0, fraudRisk = 0, validatorHealth = [] } = {}) {
  const avgHealth = validatorHealth.length ? validatorHealth.reduce((a, v) => a + Number(v.score || 0), 0) / validatorHealth.length : 1;
  let threshold = 0.67;
  if (systemLoad > 0.8) threshold += 0.03;
  if (fraudRisk > 0.05) threshold += 0.05;
  if (avgHealth < 0.7) threshold += 0.05;
  return Math.min(0.9, Math.max(0.67, threshold));
}
