import crypto from "crypto";

function canonical(obj) {
  if (Array.isArray(obj)) return `[${obj.map(canonical).join(",")}]`;
  if (obj && typeof obj === "object") {
    return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`).join(",")}}`;
  }
  return JSON.stringify(obj);
}

export function buildProposal(event, preState = {}, postState = {}) {
  const core = {
    eventId: event.eventId,
    transactionId: event.transactionId,
    region: event.region,
    partitionId: event.partitionId,
    payload: event.payload,
  };
  const serialized = canonical(core);
  const hash = crypto.createHash("sha256").update(serialized).digest("hex");
  const preStateHash = crypto.createHash("sha256").update(canonical(preState)).digest("hex");
  const postStateHash = crypto.createHash("sha256").update(canonical(postState)).digest("hex");
  const proposalId = crypto.createHash("sha256").update(`${event.eventId}|${preStateHash}|${postStateHash}`).digest("hex");
  return { ...core, hash, proposalId, preStateHash, postStateHash, amount: Number(event.payload?.amount || 0) };
}
