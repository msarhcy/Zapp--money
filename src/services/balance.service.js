import { db } from "../db/index.js";

/* =========================================================
   GET OR CREATE ACCOUNT
========================================================= */
export async function getAccount(userId, currency = "USD") {
  const existing = await db.query(
    `SELECT * FROM accounts WHERE user_id = $1 AND currency = $2`,
    [userId, currency]
  );

  if (existing.rows.length > 0) return existing.rows[0];

  const created = await db.query(
    `INSERT INTO accounts (user_id, currency, balance, available_balance, held_balance)
     VALUES ($1,$2,0,0,0)
     RETURNING *`,
    [userId, currency]
  );

  return created.rows[0];
}

/* =========================================================
   CREDIT (ADD MONEY)
========================================================= */
export async function credit(userId, amount, currency = "USD", ref = "credit") {
  const acc = await getAccount(userId, currency);

  const newBalance = Number(acc.balance) + amount;
  const newAvailable = Number(acc.available_balance) + amount;

  await db.query(
    `UPDATE accounts
     SET balance = $1,
         available_balance = $2
     WHERE id = $3`,
    [newBalance, newAvailable, acc.id]
  );

  await db.query(
    `INSERT INTO balance_ledger (account_id, type, amount, reference)
     VALUES ($1,'credit',$2,$3)`,
    [acc.id, amount, ref]
  );

  return { success: true, balance: newBalance };
}

/* =========================================================
   DEBIT (SPEND MONEY SAFELY)
========================================================= */
export async function debit(userId, amount, currency = "USD", ref = "debit") {
  const acc = await getAccount(userId, currency);

  if (Number(acc.available_balance) < amount) {
    return { success: false, error: "INSUFFICIENT_FUNDS" };
  }

  const newBalance = Number(acc.balance) - amount;
  const newAvailable = Number(acc.available_balance) - amount;

  await db.query(
    `UPDATE accounts
     SET balance = $1,
         available_balance = $2
     WHERE id = $3`,
    [newBalance, newAvailable, acc.id]
  );

  await db.query(
    `INSERT INTO balance_ledger (account_id, type, amount, reference)
     VALUES ($1,'debit',$2,$3)`,
    [acc.id, amount, ref]
  );

  return { success: true, balance: newBalance };
}

/* =========================================================
   HOLD FUNDS (STRIPE-STYLE AUTHORIZATION)
========================================================= */
export async function hold(userId, amount, currency = "USD") {
  const acc = await getAccount(userId, currency);

  if (Number(acc.available_balance) < amount) {
    return { success: false, error: "INSUFFICIENT_FUNDS" };
  }

  const newAvailable = Number(acc.available_balance) - amount;
  const newHeld = Number(acc.held_balance) + amount;

  await db.query(
    `UPDATE accounts
     SET available_balance = $1,
         held_balance = $2
     WHERE id = $3`,
    [newAvailable, newHeld, acc.id]
  );

  return { success: true, held: amount };
}

/* =========================================================
   RELEASE HOLD (SUCCESS PAYMENT)
========================================================= */
export async function releaseHold(userId, amount, currency = "USD") {
  const acc = await getAccount(userId, currency);

  const newHeld = Number(acc.held_balance) - amount;
  const newBalance = Number(acc.balance) - amount;

  await db.query(
    `UPDATE accounts
     SET balance = $1,
         held_balance = $2
     WHERE id = $3`,
    [newBalance, newHeld, acc.id]
  );

  return { success: true };
}