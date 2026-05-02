import { db } from "../db/index.js";
import { eventBus } from "../events/eventBus.js";
import { getAccount } from "./accountService.js";

export async function ensurePermissionSchema(executor = db) {
  await executor.query(`CREATE TABLE IF NOT EXISTS account_permissions (
    account_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    PRIMARY KEY (account_id,user_id)
  )`);
}

export async function grantPermission({ accountId, userId, role = "VIEWER" }, executor = db) {
  await ensurePermissionSchema(executor);
  await executor.query(`INSERT INTO account_permissions (account_id,user_id,role) VALUES ($1,$2,$3) ON CONFLICT (account_id,user_id) DO UPDATE SET role=EXCLUDED.role`, [accountId, userId, role]);
}

export async function assertUserCanDebit(userId, accountId, executor = db) {
  const account = await getAccount(accountId, executor);
  if (!account || account.status !== "ACTIVE") throw new Error("ACCOUNT_FROZEN_OR_MISSING");
  await ensurePermissionSchema(executor);
  const p = await executor.query(`SELECT role FROM account_permissions WHERE account_id=$1 AND user_id=$2`, [accountId, userId]);
  const role = p.rows[0]?.role;
  if (!(account.owner_user_id === userId || ["OWNER","ADMIN"].includes(role))) {
    eventBus.emit("UNAUTHORIZED_TRANSACTION_ATTEMPT", { userId, accountId });
    throw new Error("UNAUTHORIZED_DEBIT");
  }
  return true;
}
