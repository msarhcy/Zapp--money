import crypto from "crypto";
import { AsyncLocalStorage } from "async_hooks";

const traceStore = new AsyncLocalStorage();

function newId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function createTraceContext(seed = {}) {
  return {
    traceId: seed.traceId || newId("trc"),
    spanId: seed.spanId || newId("spn"),
    parentSpanId: seed.parentSpanId || null,
    transactionId: seed.transactionId || null,
    settlementId: seed.settlementId || null,
    workerId: seed.workerId || null,
    startedAt: Date.now(),
  };
}

export function runWithTrace(context, fn) {
  return traceStore.run(createTraceContext(context), fn);
}

export function getTraceContext() {
  return traceStore.getStore() || null;
}

export async function withSpan(name, fn, attrs = {}) {
  const parent = getTraceContext() || createTraceContext();
  const span = createTraceContext({ ...parent, spanId: newId("spn"), parentSpanId: parent.spanId, ...attrs });
  const startedAt = Date.now();
  return runWithTrace(span, async () => {
    try {
      return await fn({ name, span, startedAt });
    } finally {
      span.durationMs = Date.now() - startedAt;
    }
  });
}

export function injectTrace(target = {}) {
  const ctx = getTraceContext();
  if (!ctx) return target;
  return { ...target, traceId: ctx.traceId, spanId: ctx.spanId, parentSpanId: ctx.parentSpanId };
}
