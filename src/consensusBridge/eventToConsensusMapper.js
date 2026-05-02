import crypto from "crypto";

function normalize(value) {
  if (typeof value === "number") return Number(value.toFixed(8));
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const out = {};
    for (const k of Object.keys(value).sort()) {
      if (["timestamp", "updatedAt", "nonce", "requestId"].includes(k)) continue;
      out[k] = normalize(value[k]);
    }
    return out;
  }
  return value;
}

export function mapEventToProposal(event) {
  const canonical = {
    eventId: event.eventId,
    transactionId: event.transactionId || null,
    partitionId: event.partitionId,
    region: event.region,
    payload: normalize(event.payload || {}),
    type: event.payload?.type || event.type || "UNKNOWN",
  };
  const proposalHash = crypto.createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
  return { ...canonical, proposalHash };
}
