import { useState } from "react";
import { motion } from "framer-motion";
import { Coins, Clock, Check, ArrowRightLeft, Trophy, ClipboardList, Gift, Users, Sparkles, Zap, Loader2 } from "lucide-react";
import { useCoinWallet } from "@/lib/store";
import { useEarnOpportunities, useEarnCompletions, useCompleteEarn } from "@/lib/hooks/useEarn";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";
import { toast } from "sonner";

const CATEGORY_CONFIG: Record<string, { label: string; icon: typeof Coins }> = {
  survey: { label: "Surveys", icon: ClipboardList },
  micro_task: { label: "Tasks", icon: Zap },
  referral: { label: "Referrals", icon: Users },
  daily_reward: { label: "Daily", icon: Gift },
  promo: { label: "Promos", icon: Sparkles },
  offerwall: { label: "Offers", icon: Trophy },
};

export default function Earn() {
  const { opportunities, categories, isLoading: oppsLoading } = useEarnOpportunities();
  const { completedIds, completions, isLoading: compsLoading } = useEarnCompletions();
  const completeEarn = useCompleteEarn();
  const { coinBalance, convertCoins, convertLoading } = useCoinWallet();
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertAmount, setConvertAmount] = useState("");
  const [activeOpp, setActiveOpp] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const handleComplete = async (oppId: string) => {
    setActiveOpp(oppId);
    try {
      await completeEarn.mutateAsync(oppId);
      toast.success("Reward earned! ZappCoins credited 🎉");
    } catch (err: any) {
      toast.error(err.message || "Failed to complete");
    } finally {
      setActiveOpp(null);
    }
  };

  const handleConvert = async () => {
    const coins = parseFloat(convertAmount);
    if (coins >= 100) {
      try {
        await convertCoins(coins);
        toast.success(`Converted ${coins} ZC to R${(coins / 100).toFixed(2)}`);
        setConvertOpen(false);
        setConvertAmount("");
      } catch (err: any) {
        toast.error(err.message || "Conversion failed");
      }
    }
  };

  const filtered = selectedCategory
    ? opportunities.filter((o) => o.category === selectedCategory)
    : opportunities;
  const available = filtered.filter((o) => !completedIds.has(o.id) || o.availability_type !== "once");
  const isLoading = oppsLoading || compsLoading;

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">earn</h1>

      {/* ZappCoin Balance Card */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-2 mb-1">
          <Coins size={14} className="text-accent" />
          <p className="text-xs text-muted-foreground uppercase tracking-widest">zappcoin balance</p>
        </div>
        <p className="text-4xl font-extrabold tabular-nums tracking-tight mb-1">
          {coinBalance.toLocaleString()} <span className="text-lg text-muted-foreground">ZC</span>
        </p>
        <p className="text-xs text-muted-foreground mb-4">≈ R{(coinBalance / 100).toFixed(2)}</p>
        <button onClick={() => setConvertOpen(true)}
          className="flex items-center gap-2 text-sm font-semibold text-accent">
          <ArrowRightLeft size={16} /> Convert to Wallet
        </button>
      </motion.div>

      {/* Category Filters */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1 scrollbar-hide">
        <button onClick={() => setSelectedCategory(null)}
          className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
            !selectedCategory ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-muted-foreground"
          }`}>All</button>
        {categories.map((cat) => {
          const cfg = CATEGORY_CONFIG[cat] || { label: cat, icon: Coins };
          return (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                selectedCategory === cat ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-muted-foreground"
              }`}>
              <cfg.icon size={12} />
              {cfg.label}
            </button>
          );
        })}
      </div>

      {/* Loading */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : available.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center mb-6">
          <Trophy size={32} className="text-accent mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            {selectedCategory ? "No tasks in this category right now." : "All tasks completed! Check back soon."}
          </p>
        </div>
      ) : (
        <div className="space-y-3 mb-6">
          {available.map((opp, i) => {
            const done = completedIds.has(opp.id) && opp.availability_type === "once";
            const cfg = CATEGORY_CONFIG[opp.category] || { label: opp.category, icon: Coins };
            return (
              <motion.div key={opp.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.03 }}
                className={`glass-card rounded-2xl p-5 ${done ? "opacity-50" : ""}`}>
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-foreground/5 px-2 py-0.5 rounded-full">
                        {cfg.label}
                      </span>
                    </div>
                    <p className="font-bold text-sm">{opp.title}</p>
                    {opp.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{opp.description}</p>
                    )}
                  </div>
                  <div className="text-right ml-3">
                    <p className="text-sm font-bold text-accent">{opp.coin_reward} ZC</p>
                    <p className="text-[10px] text-muted-foreground">≈ R{(Number(opp.coin_reward) / 100).toFixed(2)}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock size={12} />
                    <span>{opp.estimated_minutes} min</span>
                  </div>
                  <ZappButton
                    onClick={() => handleComplete(opp.id)}
                    loading={activeOpp === opp.id && completeEarn.isPending}
                    disabled={done || completeEarn.isPending}
                  >
                    {done ? "Done" : "Start"}
                  </ZappButton>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Rewards History */}
      {completions.length > 0 && (
        <>
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-3">rewards history</h2>
          <div className="space-y-2 mb-6">
            {completions.slice(0, 10).map((c) => (
              <div key={c.id} className="glass-card rounded-2xl p-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
                  <Check size={16} className="text-accent" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">+{c.coin_reward} ZC earned</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(c.completed_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Convert Sheet */}
      <BottomSheet open={convertOpen} onClose={() => setConvertOpen(false)} title="Convert ZappCoins">
        <div className="space-y-4 mt-4">
          <p className="text-sm text-muted-foreground">100 ZC = R1 · You have {coinBalance.toLocaleString()} ZC</p>
          <div className="grid grid-cols-3 gap-2">
            {[500, 1000, 2500].map((amt) => (
              <button key={amt} onClick={() => setConvertAmount(String(amt))}
                disabled={coinBalance < amt}
                className={`h-12 rounded-lg font-bold text-sm transition-all ${
                  convertAmount === String(amt) ? "bg-accent text-accent-foreground" : "bg-foreground/5 text-foreground"
                } ${coinBalance < amt ? "opacity-30" : ""}`}>
                {amt} ZC
              </button>
            ))}
          </div>
          <input type="number" value={convertAmount} onChange={(e) => setConvertAmount(e.target.value)}
            placeholder="Enter amount (min 100)"
            className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 font-medium" />
          {convertAmount && parseFloat(convertAmount) >= 100 && (
            <p className="text-sm text-accent font-semibold text-center">
              = R{(parseFloat(convertAmount) / 100).toFixed(2)} wallet credit
            </p>
          )}
          <ZappButton variant="accent" onClick={handleConvert} loading={convertLoading}
            disabled={!convertAmount || parseFloat(convertAmount) < 100 || parseFloat(convertAmount) > coinBalance}>
            Convert {convertAmount || "0"} ZC
          </ZappButton>
        </div>
      </BottomSheet>
    </div>
  );
}
