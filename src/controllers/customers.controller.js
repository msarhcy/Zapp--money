import { db } from "../db/index.js";

export async function createCustomer(req, res) {
  const { name, email, metadata = {} } = req.body;
  if (!name || !email) {
    return res.status(400).json({ success: false, error: "name and email are required" });
  }

  const existing = await db.query(`SELECT * FROM customers WHERE email = $1 LIMIT 1`, [email]);
  if (existing.rows.length) {
    return res.status(409).json({ success: false, error: "CUSTOMER_ALREADY_EXISTS", customer: existing.rows[0] });
  }

  const created = await db.query(
    `INSERT INTO customers (name, email, metadata, created_at)
     VALUES ($1,$2,$3,NOW())
     RETURNING *`,
    [name, email, metadata]
  );

  return res.json({ success: true, customer: created.rows[0] });
}

export async function listCustomers(req, res) {
  const result = await db.query(`SELECT * FROM customers ORDER BY created_at DESC`);
  return res.json({ success: true, count: result.rows.length, data: result.rows });
}

export async function getCustomer(req, res) {
  const result = await db.query(`SELECT * FROM customers WHERE id = $1 LIMIT 1`, [req.params.id]);
  if (!result.rows.length) {
    return res.status(404).json({ success: false, error: "CUSTOMER_NOT_FOUND" });
  }
  return res.json({ success: true, customer: result.rows[0] });
}

export async function deleteCustomer(req, res) {
  const removed = await db.query(`DELETE FROM customers WHERE id = $1 RETURNING *`, [req.params.id]);
  if (!removed.rows.length) {
    return res.status(404).json({ success: false, error: "CUSTOMER_NOT_FOUND" });
  }
  return res.json({ success: true, deleted: removed.rows[0] });
}
