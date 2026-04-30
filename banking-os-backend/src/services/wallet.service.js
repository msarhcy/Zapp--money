const wallets = new Map(); // temporary in-memory DB

exports.createWallet = async (userId) => {
  if (!userId) throw new Error("userId required");

  const wallet = {
    userId,
    balance: 0,
    createdAt: new Date()
  };

  wallets.set(userId, wallet);

  return wallet;
};

exports.getBalance = async (userId) => {
  const wallet = wallets.get(userId);

  if (!wallet) throw new Error("Wallet not found");

  return wallet.balance;
};