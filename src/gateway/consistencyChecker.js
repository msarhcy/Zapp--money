import crypto from "crypto";

export function consistencyChecker(nodeResult, supabaseResult) {
  const nodeHash = crypto.createHash("sha256").update(JSON.stringify(nodeResult || {})).digest("hex");
  const sbHash = crypto.createHash("sha256").update(JSON.stringify(supabaseResult || {})).digest("hex");
  return { match: nodeHash === sbHash, nodeHash, sbHash };
}
