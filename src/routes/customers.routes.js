import express from "express";
import {
  createCustomer,
  listCustomers,
  getCustomer,
  deleteCustomer,
} from "../controllers/customers.controller.js";

const router = express.Router();

router.post("/create", createCustomer);
router.get("/list", listCustomers);
router.get("/:id", getCustomer);
router.delete("/:id", deleteCustomer);

export default router;
