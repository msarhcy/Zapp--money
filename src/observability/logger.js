import { getTraceContext } from "./tracing.js";

function write(level, event, payload = {}) {
  const ctx = getTraceContext() || {};
  const line = {
    level,
    timestamp: new Date().toISOString(),
    event,
    traceId: payload.traceId || ctx.traceId || null,
    transactionId: payload.transactionId || ctx.transactionId || null,
    settlementId: payload.settlementId || ctx.settlementId || null,
    workerId: payload.workerId || ctx.workerId || null,
    latencyMs: payload.latencyMs ?? null,
    ...payload,
  };
  process.stdout.write(`${JSON.stringify(line)}\n`);
}

export const logger = {
  info: (event, payload) => write("info", event, payload),
  warn: (event, payload) => write("warn", event, payload),
  error: (event, payload) => write("error", event, payload),
};
