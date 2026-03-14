import { useState, useCallback } from "react";

export interface Transaction {
  id: string;
  type: "airtime" | "electricity" | "voucher" | "topup";
  description: string;
  amount: number;
  date: string;
  status: "completed" | "pending" | "failed";
  meta?: Record<string, string>;
}

export interface WalletState {
  balance: number;
  transactions: Transaction[];
}

const INITIAL_TRANSACTIONS: Transaction[] = [
  { id: "1", type: "airtime", description: "MTN Airtime", amount: -50, date: "2026-03-14", status: "completed" },
  { id: "2", type: "electricity", description: "Electricity Token", amount: -100, date: "2026-03-13", status: "completed", meta: { token: "4512 8892 1023 4456 7789" } },
  { id: "3", type: "voucher", description: "Takealot Voucher", amount: -200, date: "2026-03-12", status: "completed" },
  { id: "4", type: "topup", description: "Wallet Top Up", amount: 500, date: "2026-03-11", status: "completed" },
  { id: "5", type: "airtime", description: "Vodacom Airtime", amount: -30, date: "2026-03-10", status: "completed" },
];

const STORAGE_KEY = "zapp_wallet";

function loadWallet(): WalletState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return { balance: 1250, transactions: INITIAL_TRANSACTIONS };
}

function saveWallet(state: WalletState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletState>(loadWallet);

  const addTransaction = useCallback((tx: Omit<Transaction, "id" | "date" | "status">) => {
    setWallet((prev) => {
      const newTx: Transaction = {
        ...tx,
        id: crypto.randomUUID(),
        date: new Date().toISOString().split("T")[0],
        status: "completed",
      };
      const next = {
        balance: prev.balance + tx.amount,
        transactions: [newTx, ...prev.transactions],
      };
      saveWallet(next);
      return next;
    });
  }, []);

  const topUp = useCallback((amount: number) => {
    addTransaction({ type: "topup", description: "Wallet Top Up", amount });
  }, [addTransaction]);

  return { ...wallet, addTransaction, topUp };
}
