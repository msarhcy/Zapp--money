import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, ArrowRight, Check, Coins, Loader2, AlertCircle } from "lucide-react";
import { useWallet } from "@/lib/store";
import { useCorridors, useSendInternational, useInternationalTransfers } from "@/lib/hooks/useTransfers";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";
import { toast } from "sonner";

type Step = "select" | "amount" | "confirm" | "success";

export default function Transfer() {
  const wallet = useWallet();
  const { corridors, isLoading: corridorsLoading } = useCorridors();
  const { transfers } = useInternationalTransfers();
  const sendMutation = useSendInternational();

  const [step, setStep] = useState<Step>("select");
  const [selectedCorridor, setSelectedCorridor] = useState<any>(null);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");

  const calculation = useMemo(() => {
    if (!selectedCorridor || !amount) return null;
    const src = parseFloat(amount);
    if (src <= 0 || isNaN(src)) return null;
    const fee = (src * selectedCorridor.fee_percentage / 100) + selectedCorridor.flat_fee;
    const net = src - fee;
    const zcAmount = net * (selectedCorridor.source?.zc_rate || 100);
    const destRate = selectedCorridor.destination?.zc_rate || 100;
    const destAmount = zcAmount / destRate;
    return {
      sourceAmount: src,
      fee,
      net,
      zcAmount,
      destAmount,
      destSymbol: selectedCorridor.destination?.symbol || "",
      destCode: selectedCorridor.destination?.code || "",
      sourceSymbol: selectedCorridor.source?.symbol || "R",
    };
  }, [selectedCorridor, amount]);

  const handleSend = async () => {
    if (!selectedCorridor || !calculation) return;
    try {
      await sendMutation.mutateAsync({
        recipient,
        sourceAmount: calculation.sourceAmount,
        destinationCurrency: selectedCorridor.destination?.code,
        corridorId: selectedCorridor.id,
      });
      setStep("success");
    } catch (err: any) {
      toast.error(err.message || "Transfer failed");
    }
  };

  const reset = () => {
    setStep("select");
    setSelectedCorridor(null);
    setRecipient("");
    setAmount("");
  };

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">international transfer</h1>

      <AnimatePresence mode="wait">
        {step === "success" ? (
          <motion.div key="success" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="text-center py-12">
            <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-accent" />
            </div>
            <h3 className="text-lg font-bold mb-1">Transfer Sent!</h3>
            <p className="text-sm text-muted-foreground mb-1">
              {calculation?.destSymbol}{calculation?.destAmount.toFixed(2)} {calculation?.destCode} to {recipient}
            </p>
            <p className="text-xs text-muted-foreground mb-6">
              via {calculation?.zcAmount.toFixed(0)} ZappCoin bridge
            </p>
            <ZappButton variant="ghost" onClick={reset}>New Transfer</ZappButton>
          </motion.div>
        ) : step === "confirm" ? (
          <motion.div key="confirm" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            className="space-y-4">
            <div className="glass-card rounded-2xl p-6">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-4">transfer summary</p>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">You send</span>
                  <span className="font-bold">R{calculation?.sourceAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Fee</span>
                  <span className="text-destructive font-semibold">-R{calculation?.fee.toFixed(2)}</span>
                </div>
                <div className="border-t border-foreground/10 pt-3 flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Coins size={12} className="text-accent" /> ZC Bridge
                  </span>
                  <span className="font-semibold text-accent">{calculation?.zcAmount.toFixed(0)} ZC</span>
                </div>
                <div className="border-t border-foreground/10 pt-3 flex justify-between">
                  <span className="text-muted-foreground text-sm">Recipient gets</span>
                  <span className="font-extrabold text-lg">
                    {calculation?.destSymbol}{calculation?.destAmount.toFixed(2)} {calculation?.destCode}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">To</span>
                  <span className="font-semibold">{recipient}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 text-destructive">
              <AlertCircle size={16} className="shrink-0" />
              <p className="text-xs">Funds are converted via ZappCoin. Exchange rates may vary.</p>
            </div>
            <ZappButton onClick={handleSend} loading={sendMutation.isPending}>
              <Globe size={16} /> Confirm Transfer
            </ZappButton>
            <ZappButton variant="ghost" onClick={() => setStep("amount")}>Go Back</ZappButton>
          </motion.div>
        ) : step === "amount" ? (
          <motion.div key="amount" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            className="space-y-4">
            <div className="glass-card rounded-2xl p-4 flex items-center gap-3">
              <Globe size={18} className="text-secondary" />
              <div>
                <p className="text-sm font-semibold">
                  {selectedCorridor?.source?.code} → {selectedCorridor?.destination?.code}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedCorridor?.destination?.country}
                </p>
              </div>
            </div>

            <input type="text" value={recipient} onChange={(e) => setRecipient(e.target.value)}
              placeholder="Recipient phone, email, or ID"
              className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium" />

            <div className="grid grid-cols-3 gap-2">
              {[200, 500, 1000].map((amt) => (
                <button key={amt} onClick={() => setAmount(String(amt))}
                  className={`h-12 rounded-lg font-bold text-sm transition-all ${
                    amount === String(amt) ? "bg-secondary text-secondary-foreground" : "bg-foreground/5 text-foreground"
                  }`}>R{amt}</button>
              ))}
            </div>

            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (R${selectedCorridor?.min_amount} - R${selectedCorridor?.max_amount})`}
              className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium" />

            {calculation && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="glass-card rounded-2xl p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Recipient gets approx.</p>
                <p className="text-2xl font-extrabold">
                  {calculation.destSymbol}{calculation.destAmount.toFixed(2)} <span className="text-sm text-muted-foreground">{calculation.destCode}</span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Fee: R{calculation.fee.toFixed(2)} · Bridge: {calculation.zcAmount.toFixed(0)} ZC
                </p>
              </motion.div>
            )}

            <ZappButton onClick={() => setStep("confirm")}
              disabled={!recipient.trim() || !calculation || calculation.sourceAmount > wallet.balance}>
              <ArrowRight size={16} /> Review Transfer
            </ZappButton>
            <ZappButton variant="ghost" onClick={() => setStep("select")}>Back</ZappButton>
          </motion.div>
        ) : (
          <motion.div key="select" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <p className="text-sm text-muted-foreground mb-2">
              Send money internationally using ZappCoin as the bridge currency
            </p>

            {corridorsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 size={24} className="animate-spin text-muted-foreground" />
              </div>
            ) : corridors.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center">
                <Globe size={32} className="text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No transfer routes available yet</p>
              </div>
            ) : (
              corridors.map((corridor) => (
                <button key={corridor.id} onClick={() => { setSelectedCorridor(corridor); setStep("amount"); }}
                  className="w-full glass-card rounded-2xl p-5 flex items-center gap-4 text-left active:scale-[0.98] transition-transform">
                  <div className="w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center">
                    <Globe size={18} className="text-secondary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-sm">{(corridor as any).destination?.country || (corridor as any).destination?.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {(corridor as any).source?.code} → {(corridor as any).destination?.code} · {corridor.fee_percentage}% fee
                    </p>
                  </div>
                  <ArrowRight size={16} className="text-muted-foreground" />
                </button>
              ))
            )}

            {/* Transfer History */}
            {transfers.length > 0 && (
              <>
                <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mt-6 mb-3">history</h2>
                {transfers.slice(0, 5).map((t) => (
                  <div key={t.id} className="glass-card rounded-2xl p-4 flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      t.status === "completed" ? "bg-accent/20" : "bg-muted/20"
                    }`}>
                      {t.status === "completed" ? <Check size={14} className="text-accent" /> : <Loader2 size={14} className="text-muted-foreground animate-spin" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{t.destination_amount} {t.destination_currency}</p>
                      <p className="text-xs text-muted-foreground">to {t.recipient_identifier}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</p>
                  </div>
                ))}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
