import { EventEmitter } from "events";
import { eventLogBroker } from "./eventLogBroker.js";
import { replicationEngine } from "./replicationEngine.js";
import { consumerGroups } from "./consumerGroups.js";
import { partitionCoordinator } from "./partitionCoordinator.js";
import { admitEvent } from "../consensusBridge/consensusAdmissionController.js";
import { consensusQueueBridge } from "../consensusBridge/consensusQueueBridge.js";
import { finalityStateTracker } from "../consensusBridge/finalityStateTracker.js";

class EventBusBridge {
  constructor() {
    this.emitter = new EventEmitter();
    this.metrics = { replication_lag_ms: 0, partition_rebalance_events: 0, event_throughput: 0, consumer_lag: {} };
  }

  on(type, handler) { this.emitter.on(type, handler); }

  async emit(type, payload = {}, options = {}) {
    const transactionId = options.transactionId || payload.transactionId || null;
    const brokerResult = await eventLogBroker.publish({ transactionId, key: transactionId || payload.accountId || type, payload: { type, ...payload } });
    if (brokerResult.duplicate) return brokerResult;
    const event = brokerResult.event;
    admitEvent(event);
    consensusQueueBridge.enqueue(event);
    await replicationEngine.replicate(event);
    // Simulated consensus finality callback
    consensusQueueBridge.markFinal(event.eventId);

    this.metrics.replication_lag_ms = replicationEngine.replicationLagMs;
    this.metrics.partition_rebalance_events = partitionCoordinator.rebalanceEvents;
    this.metrics.event_throughput = eventLogBroker.throughput;

    for (const group of ["settlement-engine", "fraud-engine", "ledger-sync", "analytics"]) {
      await consumerGroups.consume(group, event);
      this.metrics.consumer_lag[group] = consumerGroups.lag(group, event.partitionId, event.offset);
    }

    this.emitter.emit(type, { ...event, payload, transactionId, finality: finalityStateTracker.get(event.eventId).state });
    return event;
  }
}

export const eventBusBridge = new EventBusBridge();
