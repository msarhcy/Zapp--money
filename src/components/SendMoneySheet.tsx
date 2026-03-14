import { useState } from "react";
import { motion } from "framer-motion";
import { Send, Check } from "lucide-react";
import { useWallet } from "@/lib/store";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function SendMoneySheet({ open, onClose }: Props) {
  const wallet = useWallet();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSend = async () => {
    const amt = parseFloat(amount);
    if (!recipient || !amt || amt <= 0) return;
    try {
      await wallet.transfer({
        recipientUsername: recipient.replace("@", ""),
        amount: amt,
        message,
      });
      setSuccess(true);
    } catch (err: any) {
      toast.error(err.message || "Transfer failed");
    }
  };

  const handleClose = () => {
    setRecipient("");
    setAmount("");
    setMessage("");
    setSuccess(false);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={handleClose} title="Send Money">
      {success ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-8">
          <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-4">
            <Check size={32} className="text-accent" />
          </div>
          <h3 className="text-lg font-bold mb-1">money sent!</h3>
          <p className="text-sm text-muted-foreground">R{amount} to @{recipient.replace("@", "")}</p>
          <ZappButton variant="ghost" className="mt-6" onClick={handleClose}>done</ZappButton>
        </motion.div>
      ) : (
        <div className="space-y-4 mt-4">
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Username (e.g. celumusa)"
            className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium"
          />
          <div className="grid grid-cols-3 gap-2">
            {[50, 100, 200].map((amt) => (
              <button
                key={amt}
                onClick={() => setAmount(String(amt))}
                className={`h-12 rounded-lg font-bold text-sm transition-all ${
                  amount === String(amt) ? "bg-secondary text-secondary-foreground" : "bg-foreground/5 text-foreground"
                }`}
              >
                R{amt}
              </button>
            ))}
          </div>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="w-full h-14 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium"
          />
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Add a message (optional) 💸"
            className="w-full h-12 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
          />
          <ZappButton onClick={handleSend} loading={wallet.transferLoading} disabled={!recipient || !amount || parseFloat(amount) <= 0}>
            <Send size={16} /> Send R{amount || "0"}
          </ZappButton>
        </div>
      )}
    </BottomSheet>
  );
}
