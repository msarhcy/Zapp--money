import { Zap, Lightbulb, Gift, ArrowUpCircle } from "lucide-react";

const iconMap = {
  airtime: { icon: Zap, color: "text-secondary" },
  electricity: { icon: Lightbulb, color: "text-accent" },
  voucher: { icon: Gift, color: "text-primary" },
  topup: { icon: ArrowUpCircle, color: "text-accent" },
};

interface TransactionItemProps {
  tx: {
    id: string;
    type: string;
    description: string;
    amount: number;
    created_at: string;
    status: string;
  };
}

export default function TransactionItem({ tx }: TransactionItemProps) {
  const txType = tx.type as keyof typeof iconMap;
  const { icon: Icon, color } = iconMap[txType] || iconMap.airtime;
  const isPositive = tx.amount > 0;
  const date = new Date(tx.created_at).toLocaleDateString("en-ZA");

  return (
    <div className="flex items-center gap-3 py-3">
      <div className={`w-10 h-10 rounded-xl bg-foreground/5 flex items-center justify-center ${color}`}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{tx.description}</p>
        <p className="text-xs text-muted-foreground">{date}</p>
      </div>
      <span className={`text-sm font-bold tabular-nums ${isPositive ? "text-accent" : "text-foreground"}`}>
        {isPositive ? "+" : ""}R{Math.abs(tx.amount).toFixed(2)}
      </span>
    </div>
  );
}
