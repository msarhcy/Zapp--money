import crypto from "crypto";

function canonical(obj) {
  if (Array.isArray(obj)) return `[${obj.map(canonical).join(",")}]`;
  if (obj && typeof obj === "object") return `{${Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`).join(",")}}`;
  return JSON.stringify(obj);
}

export function createFinancialPacket({ packetId, fromRegion, toRegion, amount, currency, finalityProof, metadata = {} }) {
  const packet = {
    version: "mesh.v1",
    packetId,
    fromRegion,
    toRegion,
    amount: Number(amount),
    currency,
    finalityProof,
    metadata,
  };
  const serialized = canonical(packet);
  const digest = crypto.createHash("sha256").update(serialized).digest("hex");
  return Object.freeze({ ...packet, serialized, digest });
}
