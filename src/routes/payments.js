const transactions = [];

export function paymentRoutes(app, customers) {

  app.post("/charge", (req, res) => {
    const { amount, currency, customerId } = req.body;

    const customer = customers.find(c => c.id === customerId);

    if (!customer) {
      return res.status(404).json({ error: "Customer not found" });
    }

    // fraud check
    const riskScore = amount > 10000 ? 0.8 : 0.2;

    if (riskScore > 0.7) {
      return res.json({
        success: false,
        status: "DECLINED",
        riskScore,
      });
    }

    const transaction = {
      id: "txn_" + Date.now(),
      amount,
      currency,
      customerId,
      status: "succeeded",
      riskScore,
      createdAt: new Date(),
    };

    transactions.push(transaction);

    res.json({ success: true, transaction });
  });

  app.get("/transactions", (req, res) => {
    res.json({
      count: transactions.length,
      data: transactions,
    });
  });
}