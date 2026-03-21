import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Zap, Lightbulb, Gift, Send, Plus, Eye, EyeOff, Coins, Bell, Globe } from "lucide-react";
import { useWallet, useProfile, useCoinWallet } from "@/lib/store";
import { useNotifications } from "@/lib/hooks/useNotifications";
import TransactionItem from "@/components/TransactionItem";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";
import SendMoneySheet from "@/components/SendMoneySheet";

const actions = [
  { icon: Zap, label: "Airtime", path: "/buy?tab=airtime", color: "text-secondary" },
  { icon: Lightbulb, label: "Electricity", path: "/buy?tab=electricity", color: "text-accent" },
  { icon: Gift, label: "Vouchers", path: "/vouchers", color: "text-primary" },
  { icon: Send, label: "Send", path: "#send", color: "text-secondary" },
  { icon: Globe, label: "Transfer", path: "/transfer", color: "text-primary" },
];

export default function Home() {
  const navigate = useNavigate();
  const wallet = useWallet();
  const profile = useProfile();
  const { coinBalance } = useCoinWallet();
  const { unreadCount } = useNotifications();
  const [showBalance, setShowBalance] = useState(true);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");

  const handleTopUp = async () => {
    const amount = parseFloat(topUpAmount);
    if (amount > 0) {
      await wallet.topUp(amount);
      setTopUpOpen(false);
      setTopUpAmount("");
    }
  };

  const handleAction = (path: string) => {
    if (path === "#send") {
      setSendOpen(true);
    } else {
      navigate(path);
    }
  };

  const displayName = profile?.username ? `@${profile.username}` : profile?.full_name || "user";
  const initial = (profile?.full_name?.[0] || profile?.username?.[0] || "Z").toUpperCase();

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-sm text-muted-foreground">welcome back</p>
          <h1 className="text-xl font-bold tracking-tight">{displayName}</h1>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/notifications")} className="relative p-2">
            <Bell size={20} className="text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive rounded-full text-[10px] font-bold flex items-center justify-center text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-sm font-bold text-primary">{initial}</span>
          </div>
        </div>
      </div>

      {/* Balance Card */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-2xl p-6 mb-3">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs text-muted-foreground uppercase tracking-widest">wallet balance</p>
          <button onClick={() => setShowBalance(!showBalance)} className="text-muted-foreground">
            {showBalance ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
        </div>
        <p className="text-4xl font-extrabold tabular-nums tracking-tight mb-4">
          {showBalance ? `R ${wallet.balance.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}` : "R ••••••"}
        </p>
        <button onClick={() => setTopUpOpen(true)} className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Plus size={16} /> Top Up Wallet
        </button>
      </motion.div>

      {/* ZappCoin mini card */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.05 }}
        className="glass-card rounded-2xl p-4 mb-6 flex items-center justify-between cursor-pointer"
        onClick={() => navigate("/earn")}>
        <div className="flex items-center gap-2">
          <Coins size={18} className="text-accent" />
          <span className="text-sm font-semibold">{coinBalance.toLocaleString()} ZappCoins</span>
        </div>
        <span className="text-xs text-muted-foreground">≈ R{(coinBalance / 100).toFixed(2)}</span>
      </motion.div>

      {/* Action Grid */}
      <div className="grid grid-cols-5 gap-2 mb-8">
        {actions.map((action, i) => (
          <motion.button key={action.label} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ delay: i * 0.05 }} whileTap={{ scale: 0.95 }}
            onClick={() => handleAction(action.path)}
            className="flex flex-col items-center gap-2 py-4 rounded-2xl glass-card">
            <action.icon size={22} className={action.color} />
            <span className="text-[11px] font-semibold">{action.label}</span>
          </motion.button>
        ))}
      </div>

      {/* Transactions */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">recent</h2>
        <button onClick={() => navigate("/activity")} className="text-xs text-primary font-semibold">see all</button>
      </div>
      <div className="glass-card rounded-2xl px-4 divide-y divide-foreground/5">
        {wallet.transactions.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground text-sm">no transactions yet</p>
        ) : (
          wallet.transactions.slice(0, 4).map((tx) => (
            <TransactionItem key={tx.id} tx={tx} />
          ))
        )}
      </div>

      {/* Top Up Sheet */}
      <BottomSheet open={topUpOpen} onClose={() => setTopUpOpen(false)} title="Top Up Wallet">
        <div className="flex flex-col gap-4 mt-4">
          <div className="grid grid-cols-3 gap-2">
            {[100, 200, 500].map((amt) => (
              <button key={amt} onClick={() => setTopUpAmount(String(amt))}
                className={`h-12 rounded-lg font-bold text-sm transition-all ${
                  topUpAmount === String(amt) ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-foreground"
                }`}>R{amt}</button>
            ))}
          </div>
          <input type="number" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)}
            placeholder="Enter custom amount"
            className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium" />
          <div className="pt-2 pb-4">
            <ZappButton onClick={handleTopUp} loading={wallet.topUpLoading} disabled={!topUpAmount || parseFloat(topUpAmount) <= 0}>
              Top Up R{topUpAmount || "0"}
            </ZappButton>
          </div>
        </div>
      </BottomSheet>

      {/* Send Money Sheet */}
      <SendMoneySheet open={sendOpen} onClose={() => setSendOpen(false)} />
    </div>
  );
}
