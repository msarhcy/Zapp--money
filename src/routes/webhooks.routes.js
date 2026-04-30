import express from "express";

const router = express.Router();

router.post("/webhook", (req, res) => {
  console.log("EVENT:", req.body.type);

  res.json({ received: true });
});

export default router;