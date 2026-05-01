import { eventBus } from "../events/eventBus.js";
import { EVENT_TYPES } from "../events/eventTypes.js";
import { runFraudPipeline } from "../fraud/fraudPipeline.js";
import { logEvent } from "../events/eventLogger.js";
import { StreamHub } from "./streamHub.js";
import { db } from "../db/index.js";
import { runGraphBuilder } from "../graph/graphBuilder.js";
import { findBestRoute } from "../mesh/routingEngine.js";
import { optimizeFX } from "../mesh/fxOptimizer.js";
import { getBestPartners, simulateSettlement, updatePartnerHealth } from "../mesh/partnerNetwork.js";
import { rebalanceMesh } from "../mesh/treasuryMeshEngine.js";
import { systemGovernor } from "../governance/systemGovernor.js";

async function forwardToFraudEngine(packet) {
  if (packet.type !== EVENT_TYPES.TRANSACTION_CREATED) return;
  await runFraudPipeline(packet);
}

async function forwardToAnalytics(packet) {
  await logEvent({
    type: "analytics.packet",
    transactionId: packet.transactionId,
    payload: {
      sourceType: packet.type,
      createdAt: packet.createdAt,
      amount: packet.payload.amount ?? null,
      currency: packet.payload.currency ?? null,
    },
  });
}

async function forwardToGraphBuilder(packet) {
  await runGraphBuilder(packet);
}


let eventStreamBufferReady = false;
let bufferPersistenceDisabled = false;

async function ensureEventStreamBufferTable() {
  if (eventStreamBufferReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS event_stream_buffer (
      id BIGSERIAL PRIMARY KEY,
      event_type TEXT NOT NULL,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      processed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  eventStreamBufferReady = true;
}

async function writeBufferPacket(packet, processed = false) {
  if (bufferPersistenceDisabled) return;
  try {
    await ensureEventStreamBufferTable();
    await db.query(
    `INSERT INTO event_stream_buffer (event_type, payload, processed) VALUES ($1, $2, $3)`,
    [packet.type, JSON.stringify(packet), processed]
    );
  } catch (error) {
    bufferPersistenceDisabled = true;
    console.error("event_stream_buffer persistence disabled", error.message);
  }
}


async function forwardToMesh(packet) {
  if (packet.type === EVENT_TYPES.TRANSACTION_CREATED) {
    const route = findBestRoute({
      fromCurrency: packet.payload.currency || "USD",
      toCurrency: packet.payload.targetCurrency || packet.payload.currency || "USD",
      amount: Number(packet.payload.amount || 0),
    });

    if (!route) {
      eventBus.emit(EVENT_TYPES.MESH_ROUTE_FAILED, { reason: "NO_ROUTE", transactionId: packet.transactionId });
      return;
    }

    eventBus.emit(EVENT_TYPES.MESH_ROUTE_CALCULATED, { transactionId: packet.transactionId, route });

    const partner = getBestPartners(Number(packet.payload.amount || 0), packet.payload.currency || "USD", packet.payload.region || "GLOBAL")[0] || null;
    if (partner) eventBus.emit(EVENT_TYPES.MESH_PARTNER_SELECTED, { transactionId: packet.transactionId, partnerId: partner.id, routeId: route.routeId });

    const fx = optimizeFX({ amount: packet.payload.amount || 0, spread: 0.004, volatility: 0.02, liquidityPressure: 0.6 });
    eventBus.emit(EVENT_TYPES.MESH_FX_OPTIMIZED, { transactionId: packet.transactionId, fx });

    const approved = systemGovernor.validateMeshRoute(route);
    if (!approved.ok) {
      eventBus.emit(EVENT_TYPES.MESH_ROUTE_FAILED, { transactionId: packet.transactionId, reason: approved.reason, routeId: route.routeId });
      return;
    }

    eventBus.emit(EVENT_TYPES.MESH_SETTLEMENT_SCHEDULED, { transactionId: packet.transactionId, routeId: route.routeId, steps: route.steps });

    if (partner) {
      const sim = await simulateSettlement(partner.id, { id: packet.transactionId });
      updatePartnerHealth({ partnerId: partner.id, success: sim.success, latency: sim.latency });
    }
  }

  if (packet.type === EVENT_TYPES.SETTLEMENT_COMPLETED) {
    await rebalanceMesh(packet.payload || {});
  }
}

function normalizeEvent(event) {
  return {
    type: event.type,
    transactionId: event.transactionId || null,
    createdAt: new Date().toISOString(),
    payload: event.payload || {},
  };
}

const streamHub = new StreamHub({
  batchSize: 20,
  maxQueueSize: 5000,
  handler: async (batch) => {
    await Promise.all(
      batch.map(async (packet) => {
        await writeBufferPacket(packet, false);
        await Promise.all([
          forwardToFraudEngine(packet),
          forwardToAnalytics(packet),
          forwardToGraphBuilder(packet),
          forwardToMesh(packet),
        ]);
        await writeBufferPacket(packet, true);
      })
    );
  },
});

let streamProcessorInitialized = false;

export function initStreamProcessor() {
  if (streamProcessorInitialized) return;

  const subscribedTypes = Object.values(EVENT_TYPES);

  for (const eventType of subscribedTypes) {
    eventBus.on(eventType, (event) => {
      streamHub.enqueue(normalizeEvent(event));
    });
  }

  streamProcessorInitialized = true;
}
