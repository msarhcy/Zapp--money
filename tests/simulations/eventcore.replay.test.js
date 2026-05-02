import { EventLog } from "../../src/eventcore/eventLog.js";
import { eventcorePartitionCoordinator } from "../../src/eventcore/partitionCoordinator.js";

const log = new EventLog({ coordinator: eventcorePartitionCoordinator });
log.append({ type: "A", payload: { x: 1 }, partitionKey: "u1" });
log.append({ type: "B", payload: { x: 2 }, partitionKey: "u1" });
const events = log.replayAll();
console.log(JSON.stringify({ replayCount: events.length, ordered: events[0].offset <= events[1].offset }));
