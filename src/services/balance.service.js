import { getBalance as getLedgerBalance } from "./ledger.service.js";

<<<<<<< HEAD
function getExecutor(client = null) {
  return client || db;
}

export async function getAccount(userId, currency = "USD", client = null, lock = false) {
  const exec = getExecutor(client);
  const lockClause = lock ? " FOR UPDATE" : "";

  const existing = await exec.query(
    `SELECT * FROM accounts WHERE user_id = $1 AND currency = $2${lockClause}`,
    [userId, currency]
  );

  if (existing.rows.length > 0) return existing.rows[0];

  const created = await exec.query(
    `INSERT INTO accounts (user_id, currency, balance, available_balance, held_balance)
     VALUES ($1,$2,0,0,0)
     RETURNING *`,
    [userId, currency]
  );

  if (!lock) return created.rows[0];

  const locked = await exec.query(
    `SELECT * FROM accounts WHERE id = $1 FOR UPDATE`,
    [created.rows[0].id]
  );
  return locked.rows[0];
}

export async function credit(userId, amount, currency = "USD", ref = "credit", client = null) {
  const exec = getExecutor(client);
  const acc = await getAccount(userId, currency, client, true);
  const newBalance = Number(acc.balance) + amount;
  const newAvailable = Number(acc.available_balance) + amount;

  await exec.query(
    `UPDATE accounts SET balance = $1, available_balance = $2 WHERE id = $3`,
    [newBalance, newAvailable, acc.id]
  );

  await exec.query(
    `INSERT INTO balance_ledger (account_id, type, amount, reference) VALUES ($1,'credit',$2,$3)`,
    [acc.id, amount, ref]
  );

  return { success: true, balance: newBalance };
}

export async function debit(userId, amount, currency = "USD", ref = "debit", client = null) {
  const exec = getExecutor(client);
  const acc = await getAccount(userId, currency, client, true);

  if (Number(acc.available_balance) < amount) {
    throw new Error("INSUFFICIENT_FUNDS");
  }

  const newBalance = Number(acc.balance) - amount;
  const newAvailable = Number(acc.available_balance) - amount;

  await exec.query(
    `UPDATE accounts SET balance = $1, available_balance = $2 WHERE id = $3`,
    [newBalance, newAvailable, acc.id]
  );

  await exec.query(
    `INSERT INTO balance_ledger (account_id, type, amount, reference) VALUES ($1,'debit',$2,$3)`,
    [acc.id, amount, ref]
  );

  return { success: true, balance: newBalance };
}

export async function hasSufficientFunds(userId, amount, currency = "USD") {
  const acc = await getAccount(userId, currency);
  return Number(acc.available_balance) >= amount;
}
=======
export async function getBalance(userId, currency = "ZAR", client = null) {
  return getLedgerBalance(userId, currency, client || undefined);
}

export async function hasSufficientFunds(userId, amount, currency = "ZAR", client = null) {
  const balanceCents = await getBalance(userId, currency, client);
  return balanceCents >= Math.round(Number(amount) * 100);
}
>>>>>>> codex/scan-repositories-for-backend-updates-icb7lb
