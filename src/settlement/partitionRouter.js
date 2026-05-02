import crypto from "crypto";

export function computePartition(transactionId, partitionCount) {
  const hash = crypto.createHash("sha256").update(String(transactionId)).digest();
  const num = hash.readUInt32BE(0);
  return num % Math.max(1, partitionCount);
}

export function shardKey({ region = "global", partition = 0, priority = "normal" }) {
  return `${region}:${partition}:${priority}`;
}
