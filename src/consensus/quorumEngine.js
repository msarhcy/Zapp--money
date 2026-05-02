export function resolveQuorum(votes, totalWeight) {
  const acceptedWeight = votes.filter((v) => v.valid).reduce((a, v) => a + v.weight, 0);
  const threshold = (2 / 3) * totalWeight;
  if (acceptedWeight > threshold) return { state: "ACCEPTED", acceptedWeight, threshold };
  if ((totalWeight - acceptedWeight) > (totalWeight / 3)) return { state: "REJECTED", acceptedWeight, threshold };
  return { state: "PENDING", acceptedWeight, threshold };
}
