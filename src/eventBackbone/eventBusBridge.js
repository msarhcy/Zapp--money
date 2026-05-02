import { EventEmitter } from "events";
import { eventLogBroker } from "./eventLogBroker.js";
import { replicationEngine } from "./replicationEngine.js";
import { consumerGroups } from "./consumerGroups.js";
import { partitionCoordinator } from "./partitionCoordinator.js";
import { admitEvent } from "../consensusBridge/consensusAdmissionController.js";
import { consensusQueueBridge } from "../consensusBridge/consensusQueueBridge.js";
import { finalityStateTracker } from "../consensusBridge/finalityStateTracker.js";
import { buildProposal } from "../consensus/consensusProposalEngine.js";
import { validatorNetwork } from "../consensus/validatorNetwork.js";
import { resolveQuorum } from "../consensus/quorumEngine.js";
import { detectFraud } from "../consensus/fraudProofEngine.js";
import { createFinalityCertificate } from "../consensus/finalityAttestationLayer.js";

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
    const proposal = buildProposal(event, { balanceVersion: 0 }, { balanceVersion: 1 });
    const votes = validatorNetwork.verify(proposal);
    const quorum = resolveQuorum(votes, validatorNetwork.totalWeight());
    const fraud = detectFraud(proposal, { [event.region]: proposal.postStateHash });
    if (quorum.state === "ACCEPTED" && !fraud.fraud) {
      const certificate = createFinalityCertificate({ proposal, quorum, votes });
      consensusQueueBridge.markFinal(event.eventId);
      event.certificate = certificate;
    } else {
      consensusQueueBridge.markRejected(event.eventId, fraud.fraud ? "FRAUD_PROOF" : quorum.state);
    }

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
