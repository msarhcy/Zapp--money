const express = require("express");
const router = express.Router();

const paymentController = require("../controllers/payment.controller");

// Send payment
router.post("/send", paymentController.sendPayment);

// Check settlement status
router.get("/status/:id", paymentController.getStatus);

module.exports = router;