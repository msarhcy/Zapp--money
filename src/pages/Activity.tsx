import { useWallet } from "@/lib/store";
import TransactionItem from "@/components/TransactionItem";

export default function Activity() {
  const { transactions } = useWallet();

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">activity</h1>
      <div className="glass-card rounded-2xl px-4 divide-y divide-foreground/5">
        {transactions.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground text-sm">no transactions yet</p>
        ) : (
          transactions.map((tx) => <TransactionItem key={tx.id} tx={tx} />)
        )}
      </div>
    </div>
  );
}
