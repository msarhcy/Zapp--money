import express from "express";
import { db } from "../store/memory.db.js";

const router = express.Router();

/* =========================================================
   CREATE CUSTOMER (SAFE + FINTECH READY)
========================================================= */
router.post("/create", (req, res) => {
  const { name, email, metadata = {} } = req.body;

  // basic validation (upgrade later to Joi/Zod)
  if (!name || !email) {
    return res.status(400).json({
      success: false,
      error: "name and email are required",
    });
  }

  // prevent duplicate emails (basic safety layer)
  const existing = db.customers.find((c) => c.email === email);

  if (existing) {
    return res.status(409).json({
      success: false,
      error: "CUSTOMER_ALREADY_EXISTS",
      customer: existing,
    });
  }

  const customer = {
    id: "cus_" + Date.now(),
    name,
    email,
    metadata,
    createdAt: new Date().toISOString(),
  };

  db.customers.push(customer);

  res.json({
    success: true,
    customer,
  });
});

/* =========================================================
   LIST CUSTOMERS (LEDGER VIEW)
========================================================= */
router.get("/list", (req, res) => {
  res.json({
    success: true,
    count: db.customers.length,
    data: db.customers,
  });
});

/* =========================================================
   GET SINGLE CUSTOMER (STRIPE STYLE)
========================================================= */
router.get("/:id", (req, res) => {
  const customer = db.customers.find((c) => c.id === req.params.id);

  if (!customer) {
    return res.status(404).json({
      success: false,
      error: "CUSTOMER_NOT_FOUND",
    });
  }

  res.json({
    success: true,
    customer,
  });
});

/* =========================================================
   DELETE CUSTOMER (SOFT REMOVE READY)
========================================================= */
router.delete("/:id", (req, res) => {
  const index = db.customers.findIndex((c) => c.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({
      success: false,
      error: "CUSTOMER_NOT_FOUND",
    });
  }

  const removed = db.customers.splice(index, 1);

  res.json({
    success: true,
    deleted: removed[0],
  });
});

export default router;