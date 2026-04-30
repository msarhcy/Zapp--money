const express = require("express");
const router = express.Router();

const walletController = require("../controllers/wallet.controller");

// Get wallet balance
router.get("/:userId", walletController.getWallet);

module.exports = router;