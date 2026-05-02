import express from "express";

const router = express.Router();

router.get("/:userId", async (req, res) => {
  const { userId } = req.params;
  return res.json({
    success: true,
    wallet: {
      userId,
      balance: null,
      currency: "ZAR",
    },
  });
});

export default router;
