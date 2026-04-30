import { db } from "../store/memory.db.js";

export function createCharge({ amount, currency, customerId }) {
  const customer = db.customers.find(c => c.id === customerId);

  if (!customer) {
    throw new Error("CUSTOMER_NOT_FOUND");
  }

  const risk = amount > 10000 ? 0.8 : 0.2;

  if (risk > 0.7) {
    return {
      success: false,
      status: "DECLINED_HIGH_RISK",
      risk,
    };
  }

  const tx = {
    id: "txn_" + Date.now(),
    type: "charge",
    amount,
    currency,
    customerId,
    risk,
    status: "succeeded",
    createdAt: new Date(),
  };

  db.transactions.push(tx);

  return { success: true, transaction: tx };
}