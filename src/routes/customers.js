const customers = [];

export function customerRoutes(app) {

  app.post("/customers", (req, res) => {
    const { name, email } = req.body;

    const customer = {
      id: "cus_" + Date.now(),
      name,
      email,
      createdAt: new Date(),
    };

    customers.push(customer);

    res.json({ success: true, customer });
  });

  app.get("/customers", (req, res) => {
    res.json(customers);
  });
}
