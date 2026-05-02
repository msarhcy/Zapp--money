import { ConsumerGroupManager } from "../../src/eventcore/consumerGroupManager.js";

const cgm = new ConsumerGroupManager({ partitions: 4 });
cgm.register("g", "c1", async () => {});
cgm.register("g", "c2", async () => {});
cgm.unregister("g", "c1");
console.log(JSON.stringify({ reassigned: true, assignments: [...cgm.groups.get("g").assignments.values()] }));
