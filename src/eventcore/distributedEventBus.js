import { EventEmitter } from "events";

export class DistributedEventBus {
  constructor({ legacyBus, eventLog, consumerGroups, replicationEngine } = {}) {
    this.legacyBus = legacyBus;
    this.eventLog = eventLog;
    this.consumerGroups = consumerGroups;
    this.replicationEngine = replicationEngine;
    this.emitter = new EventEmitter();
    this.retryQueue = [];
    this.metrics = { events_written_total: 0, events_failed_total: 0, partition_lag: {}, consumer_lag_per_partition: {}, replication_delay_ms: 0 };
  }

  on(type, handler) { this.emitter.on(type, handler); }

  async emit(type, payload = {}, options = {}) {
    try {
      const partitionKey = options.partitionKey || options.transactionId || payload.transactionId || payload.accountId || type;
      const event = this.eventLog.append({ type, payload, partitionKey });
      this.metrics.events_written_total += 1;
      await this.replicationEngine.replicate(event);
      this.metrics.replication_delay_ms = this.replicationEngine.replication_delay_ms;
      this.legacyBus?.emit?.(type, payload, options);
      this.emitter.emit(type, event);
      return event;
    } catch (error) {
      this.metrics.events_failed_total += 1;
      this.retryQueue.push({ type, payload, options, error: error.message, ts: Date.now() });
      throw error;
    }
  }
}
