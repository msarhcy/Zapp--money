import { db } from "../db/index.js";

export async function rebalancePartitions(workerIds = []) {
  if (!workerIds.length) return { moved: 0 };
  const { rows } = await db.query("SELECT id, partition_id FROM settlement_queue WHERE status IN ('QUEUED','RETRYING') ORDER BY created_at ASC");
  let moved = 0;
  for (const row of rows) {
    const target = row.partition_id % workerIds.length;
    const owner = workerIds[target];
    await db.query("UPDATE settlement_queue SET locked_by = NULL WHERE id = $1", [row.id]);
    moved += owner ? 1 : 0;
  }
  return { moved };
}
