import { EventLog } from "../../src/eventcore/eventLog.js";
import { eventcorePartitionCoordinator } from "../../src/eventcore/partitionCoordinator.js";

const log = new EventLog({ coordinator: eventcorePartitionCoordinator });
for (let i = 0; i < 5; i += 1) log.append({ type: "E", payload: { i }, partitionKey: "same-key" });
const p = eventcorePartitionCoordinator.partitionForKey("same-key");
const seq = log.readPartition(p).map((e) => e.offset);
const ordered = seq.every((v, idx) => idx === 0 || seq[idx - 1] < v);
console.log(JSON.stringify({ ordered, seq }));
