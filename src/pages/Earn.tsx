import { useState } from "react";
import { motion } from "framer-motion";
import { Coins, Clock, Check, ArrowRightLeft, Trophy } from "lucide-react";
import { useSurveys, useCoinWallet } from "@/lib/store";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";
import { toast } from "sonner";

export default function Earn() {
  const { surveys, completedIds, completeSurvey, completeLoading } = useSurveys();
  const { coinBalance, convertCoins, convertLoading } = useCoinWallet();
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertAmount, setConvertAmount] = useState("");
  const [activeSurvey, setActiveSurvey] = useState<string | null>(null);

  const handleComplete = async (surveyId: string) => {
    setActiveSurvey(surveyId);
    try {
      await completeSurvey(surveyId);
      toast.success("Survey completed! ZappCoins earned 🎉");
    } catch (err: any) {
      toast.error(err.message || "Failed to complete survey");
    } finally {
      setActiveSurvey(null);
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

  const available = surveys.filter((s) => !completedIds.has(s.id));
  const completed = surveys.filter((s) => completedIds.has(s.id));

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">earn</h1>

      {/* ZappCoin Balance Card */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-2xl p-6 mb-6"
      >
        <div className="flex items-center gap-2 mb-1">
          <Coins size={14} className="text-accent" />
          <p className="text-xs text-muted-foreground uppercase tracking-widest">zappcoin balance</p>
        </div>
        <p className="text-4xl font-extrabold tabular-nums tracking-tight mb-1">
          {coinBalance.toLocaleString()} <span className="text-lg text-muted-foreground">ZC</span>
        </p>
        <p className="text-xs text-muted-foreground mb-4">≈ R{(coinBalance / 100).toFixed(2)}</p>
        <button
          onClick={() => setConvertOpen(true)}
          className="flex items-center gap-2 text-sm font-semibold text-accent"
        >
          <ArrowRightLeft size={16} /> Convert to Wallet
        </button>
      </motion.div>

      {/* Available Surveys */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">available surveys</h2>
        <span className="text-xs text-accent font-semibold">{available.length} available</span>
      </div>

      {available.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center mb-6">
          <Trophy size={32} className="text-accent mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">All surveys completed! Check back soon.</p>
        </div>
      ) : (
        <div className="space-y-3 mb-6">
          {available.map((survey, i) => (
            <motion.div
              key={survey.id}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.05 }}
              className="glass-card rounded-2xl p-5"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <p className="font-bold text-sm">{survey.title}</p>
                  {survey.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">{survey.description}</p>
                  )}
                </div>
                <div className="text-right ml-3">
                  <p className="text-sm font-bold text-accent">{survey.reward_coins} ZC</p>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock size={12} />
                  <span>{survey.estimated_minutes} min</span>
                </div>
                <ZappButton
                  size="sm"
                  onClick={() => handleComplete(survey.id)}
                  loading={activeSurvey === survey.id && completeLoading}
                  disabled={completeLoading}
                >
                  Start Survey
                </ZappButton>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Completed Surveys */}
      {completed.length > 0 && (
        <>
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-3">completed</h2>
          <div className="space-y-2 mb-6">
            {completed.map((survey) => (
              <div key={survey.id} className="glass-card rounded-2xl p-4 flex items-center gap-3 opacity-60">
                <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
                  <Check size={16} className="text-accent" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{survey.title}</p>
                  <p className="text-xs text-muted-foreground">+{survey.reward_coins} ZC earned</p>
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
              <button
                key={amt}
                onClick={() => setConvertAmount(String(amt))}
                disabled={coinBalance < amt}
                className={`h-12 rounded-lg font-bold text-sm transition-all ${
                  convertAmount === String(amt) ? "bg-accent text-accent-foreground" : "bg-foreground/5 text-foreground"
                } ${coinBalance < amt ? "opacity-30" : ""}`}
              >
                {amt} ZC
              </button>
            ))}
          </div>
          <input
            type="number"
            value={convertAmount}
            onChange={(e) => setConvertAmount(e.target.value)}
            placeholder="Enter amount (min 100)"
            className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 font-medium"
          />
          {convertAmount && parseFloat(convertAmount) >= 100 && (
            <p className="text-sm text-accent font-semibold text-center">
              = R{(parseFloat(convertAmount) / 100).toFixed(2)} wallet credit
            </p>
          )}
          <ZappButton
            variant="accent"
            onClick={handleConvert}
            loading={convertLoading}
            disabled={!convertAmount || parseFloat(convertAmount) < 100 || parseFloat(convertAmount) > coinBalance}
          >
            Convert {convertAmount || "0"} ZC
          </ZappButton>
        </div>
      </BottomSheet>
    </div>
  );
}
