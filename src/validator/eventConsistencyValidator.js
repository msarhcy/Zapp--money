export function validateEventConsistency(events = []) {
  const seen = new Set();
  const txState = new Map();
  let duplicates = 0;
  for (const e of events) {
    if (seen.has(e.id)) duplicates += 1;
    seen.add(e.id);
    const tx = e.payload?.transactionId;
    if (tx) txState.set(tx, e.type);
  }
  return { ok: duplicates === 0, duplicates, transactions: txState.size };
}
