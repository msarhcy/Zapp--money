import { mapEventToProposal } from "./eventToConsensusMapper.js";
import { finalityStateTracker, FINALITY_STATES } from "./finalityStateTracker.js";

export class ConsensusQueueBridge {
  constructor({ maxQueue = 5000, batchSize = 100 } = {}) {
    this.maxQueue = maxQueue;
    this.batchSize = batchSize;
    this.partitionQueues = new Map();
  }

  enqueue(event) {
    const pid = event.partitionId;
    if (!this.partitionQueues.has(pid)) this.partitionQueues.set(pid, []);
    const q = this.partitionQueues.get(pid);
    if (q.length >= this.maxQueue) throw new Error("CONSENSUS_BACKPRESSURE");
    q.push(event);
    finalityStateTracker.set(event.eventId, FINALITY_STATES.VOTING);
  }

  nextBatch(partitionId) {
    const q = this.partitionQueues.get(partitionId) || [];
    const batch = q.splice(0, this.batchSize);
    return batch.map(mapEventToProposal);
  }

  markFinal(eventId) { finalityStateTracker.set(eventId, FINALITY_STATES.FINAL); }
  markRejected(eventId, reason) { finalityStateTracker.set(eventId, FINALITY_STATES.REJECTED, { reason }); }
}

export const consensusQueueBridge = new ConsensusQueueBridge();
