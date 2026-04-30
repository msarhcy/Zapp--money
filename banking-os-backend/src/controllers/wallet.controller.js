const pool = require("../config/db");

exports.getWallet = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM wallets WHERE user_id = $1",
      [req.params.userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        error: "Wallet not found"
      });
    }

    res.json({
      success: true,
      wallet: result.rows[0]
    });

  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      error: "SERVER_ERROR"
    });
  }
};