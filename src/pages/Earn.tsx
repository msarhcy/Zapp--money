import { useState } from "react";
import { motion } from "framer-motion";
import { Clock, Check, Trophy, ClipboardList, Gift, Users, Sparkles, Zap, Loader2, TrendingUp } from "lucide-react";
import { useEarnOpportunities, useEarnCompletions, useCompleteEarn } from "@/lib/hooks/useEarn";
import ZappButton from "@/components/ZappButton";
import { toast } from "sonner";

const CATEGORY_CONFIG: Record<string, { label: string; icon: typeof TrendingUp }> = {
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
  const [activeOpp, setActiveOpp] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const handleComplete = async (oppId: string) => {
    setActiveOpp(oppId);
    try {
      await completeEarn.mutateAsync(oppId);
      toast.success("Reward earned! Wallet credited 🎉");
    } catch (err: any) {
      toast.error(err.message || "Failed to complete");
    } finally {
      setActiveOpp(null);
    }
  };

  const filtered = selectedCategory
    ? opportunities.filter((o) => o.category === selectedCategory)
    : opportunities;
  const available = filtered.filter((o) => !completedIds.has(o.id) || o.availability_type !== "once");
  const isLoading = oppsLoading || compsLoading;

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-2">earn</h1>
      <p className="text-sm text-muted-foreground mb-6">Complete tasks to earn real money into your wallet</p>

      {/* Category Filters */}
      {categories.length > 0 && (
        <div className="flex gap-2 mb-5 overflow-x-auto pb-1 scrollbar-hide">
          <button onClick={() => setSelectedCategory(null)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              !selectedCategory ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-muted-foreground"
            }`}>All</button>
          {categories.map((cat) => {
            const cfg = CATEGORY_CONFIG[cat] || { label: cat, icon: TrendingUp };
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
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : available.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center mb-6">
          <TrendingUp size={36} className="text-muted-foreground/30 mx-auto mb-3" />
          <p className="font-semibold text-sm mb-1">
            {selectedCategory ? "No tasks in this category" : "No earning tasks available"}
          </p>
          <p className="text-xs text-muted-foreground">
            {opportunities.length === 0 
              ? "Earning opportunities are being added. Check back soon!"
              : "All tasks completed! Check back later for new ones."}
          </p>
        </div>
      ) : (
        <div className="space-y-3 mb-6">
          {available.map((opp, i) => {
            const done = completedIds.has(opp.id) && opp.availability_type === "once";
            const cfg = CATEGORY_CONFIG[opp.category] || { label: opp.category, icon: TrendingUp };
            const rewardValue = opp.estimated_fiat_value || (Number(opp.coin_reward) / 100);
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
                    <p className="text-sm font-bold text-accent">R{rewardValue.toFixed(2)}</p>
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
                  <p className="text-sm font-semibold">Reward earned</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(c.completed_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-sm font-bold text-accent">+R{(Number(c.coin_reward) / 100).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
