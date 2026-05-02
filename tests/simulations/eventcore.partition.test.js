import { eventcorePartitionCoordinator } from "../../src/eventcore/partitionCoordinator.js";

const k = "acct-123";
const p1 = eventcorePartitionCoordinator.partitionForKey(k);
const p2 = eventcorePartitionCoordinator.partitionForKey(k);
console.log(JSON.stringify({ deterministic: p1 === p2, partition: p1 }));
