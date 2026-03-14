import { Zap, Lightbulb, Gift, ArrowUpCircle } from "lucide-react";
import type { Transaction } from "@/lib/store";

const iconMap = {
  airtime: { icon: Zap, color: "text-secondary" },
  electricity: { icon: Lightbulb, color: "text-accent" },
  voucher: { icon: Gift, color: "text-primary" },
  topup: { icon: ArrowUpCircle, color: "text-accent" },
};

export default function TransactionItem({ tx }: { tx: Transaction }) {
  const { icon: Icon, color } = iconMap[tx.type];
  const isPositive = tx.amount > 0;

  return (
    <div className="flex items-center gap-3 py-3">
      <div className={`w-10 h-10 rounded-xl bg-foreground/5 flex items-center justify-center ${color}`}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{tx.description}</p>
        <p className="text-xs text-muted-foreground">{tx.date}</p>
      </div>
      <span className={`text-sm font-bold tabular-nums ${isPositive ? "text-accent" : "text-foreground"}`}>
        {isPositive ? "+" : ""}R{Math.abs(tx.amount).toFixed(2)}
      </span>
    </div>
  );
}
