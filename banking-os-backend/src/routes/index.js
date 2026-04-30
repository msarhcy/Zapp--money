const express = require("express");

const router = express.Router();

// Routes
const paymentRoutes = require("./payment.routes");
const walletRoutes = require("./wallet.routes");

router.use("/payments", paymentRoutes);
router.use("/wallet", walletRoutes);

module.exports = router;