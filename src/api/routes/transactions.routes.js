import express from "express";
import { createTransaction } from "../controllers/transaction.controller.js";

const router = express.Router();

router.post("/", (req, res, next) => {
  req.body = { ...(req.body || {}), traceId: req.headers["x-request-id"] || null };
  return createTransaction(req, res, next);
});

export default router;
