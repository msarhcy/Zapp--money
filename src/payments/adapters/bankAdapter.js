import crypto from "crypto";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function processPayment(payload) { await wait(120 + Math.random() * 180); return Math.random() < 0.08 ? { ok: false, status: "FAILED", reason: "BANK_TIMEOUT" } : { ok: true, status: "PENDING", externalId: `bnk_${crypto.randomUUID()}` }; }
export async function verifyStatus() { await wait(60); return { status: Math.random() < 0.9 ? "CONFIRMED" : "PENDING" }; }
export async function handleWebhook(event) { return { valid: true, normalized: event }; }
