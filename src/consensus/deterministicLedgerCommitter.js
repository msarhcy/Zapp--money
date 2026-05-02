const committed = new Set();

export function commitWithFinality({ certificate, apply }) {
  if (!certificate?.certificateHash) throw new Error("MISSING_FINALITY_CERTIFICATE");
  if (committed.has(certificate.eventId)) return { committed: false, reason: "DUPLICATE_EVENT" };
  const result = apply();
  committed.add(certificate.eventId);
  return { committed: true, certificateHash: certificate.certificateHash, result };
}
