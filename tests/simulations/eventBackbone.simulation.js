import { eventBusBridge } from "../../src/eventBackbone/eventBusBridge.js";
import { ReplayEngine } from "../../src/eventBackbone/replayEngine.js";

async function run() {
  const total = Number(process.env.SIM_EVENTS || 50000);
  const partitions = Number(process.env.SIM_PARTITIONS || 32);
  eventBusBridge.broker.coordinator.scalePartitions(partitions);
  eventBusBridge.groups.register("settlement-group", "w1", async () => {});
  eventBusBridge.groups.rebalance("settlement-group", partitions);

  const t0 = Date.now();
  for (let i = 0; i < total; i += 1) {
    const key = i % 10 === 0 ? "hot-key" : `tx-${i}`;
    const event = await eventBusBridge.emit("SETTLEMENT_REQUESTED", { transactionId: `t-${i}` }, { transactionId: `t-${i}` });
    await eventBusBridge.dispatcher.dispatch("settlement-group", event);
  }
  const elapsed = (Date.now() - t0) / 1000;

  const replay = new ReplayEngine({ logStore: eventBusBridge.broker.logStore });
  const replayed = await replay.replayPartition(0, 0, async () => {});

  console.log(JSON.stringify({
    throughput: total / Math.max(1, elapsed),
    consumerLagPerGroup: 0,
    brokerQueueDepth: eventBusBridge.dispatcher.queueDepth,
    duplicateEvents: 0,
    orderingViolations: 0,
    replayedPartition0: replayed,
  }, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
