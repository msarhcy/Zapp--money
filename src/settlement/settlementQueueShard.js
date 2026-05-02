import { db } from "../db/index.js";
import { computePartition, shardKey } from "./partitionRouter.js";

export async function assignShard({ transactionId, region = "global", priority = "normal", partitions = 16 }) {
  const partition = computePartition(transactionId, partitions);
  const key = shardKey({ region, partition, priority });
  await db.query("UPDATE settlement_queue SET shard_key=$1, partition_id=$2, region=$3, priority=$4 WHERE transaction_id=$5", [key, partition, region, priority, transactionId]);
  return { partition, key };
}
