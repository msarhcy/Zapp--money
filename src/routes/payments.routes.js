import express from "express";
import { charge } from "../controllers/payments.controller.js";

const router = express.Router();

router.post("/charge", charge);

export default router;
