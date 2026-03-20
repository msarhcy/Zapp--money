import { useState } from "react";
import { Bell, ChevronRight, Coins, Copy, Check, Pencil, X, Settings, ScanLine } from "lucide-react";
import { motion } from "framer-motion";
import { useProfile, useCoinWallet } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import ZappButton from "@/components/ZappButton";
import QRCodeDisplay from "@/components/QRCodeDisplay";
import QRScanner from "@/components/QRScanner";
import SendMoneySheet from "@/components/SendMoneySheet";

export default function Profile() {
  const profile = useProfile();
  const { coinBalance } = useCoinWallet();
  const navigate = useNavigate();
  const [showQR, setShowQR] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [sendToUser, setSendToUser] = useState("");
  const [copied, setCopied] = useState(false);

  const initial = (profile?.full_name?.[0] || profile?.username?.[0] || "Z").toUpperCase();

  const copyReferral = () => {
    if (profile?.referral_code) {
      navigator.clipboard.writeText(profile.referral_code);
      setCopied(true);
      toast.success("Referral code copied!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleQRScan = (username: string) => {
    setScannerOpen(false);
    setSendToUser(username);
    setSendOpen(true);
  };

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold tracking-tight">profile</h1>
        <button onClick={() => navigate("/settings")} className="p-2 rounded-lg bg-foreground/5">
          <Settings size={18} className="text-muted-foreground" />
        </button>
      </div>

      {/* Profile Card */}
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-2xl p-6 flex items-center gap-4 mb-4">
        <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center">
          <span className="text-xl font-bold text-primary">{initial}</span>
        </div>
        <div className="flex-1">
          <p className="font-bold">{profile?.full_name || "User"}</p>
          <p className="text-sm text-muted-foreground">@{profile?.username || "user"}</p>
          <p className="text-xs text-muted-foreground">{profile?.phone_number || ""}</p>
        </div>
      </motion.div>

      {/* Zapp Pay QR */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.05 }}
        className="mb-4">
        <button onClick={() => setShowQR(!showQR)}
          className="w-full glass-card rounded-2xl p-4 flex items-center justify-between text-left">
          <span className="text-sm font-semibold">My Zapp Pay QR</span>
          <ChevronRight size={16} className={`text-muted-foreground transition-transform ${showQR ? "rotate-90" : ""}`} />
        </button>
        {showQR && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="mt-2">
            <QRCodeDisplay />
          </motion.div>
        )}
      </motion.div>

      {/* Scan to Pay */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.08 }}>
        <button onClick={() => setScannerOpen(true)}
          className="w-full glass-card rounded-2xl p-4 flex items-center gap-3 mb-4 text-left">
          <ScanLine size={18} className="text-primary" />
          <span className="text-sm font-semibold flex-1">Scan to Pay</span>
          <ChevronRight size={16} className="text-muted-foreground" />
        </button>
      </motion.div>

      {/* Referral Code */}
      {profile?.referral_code && (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }}
          className="glass-card rounded-2xl p-4 mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-0.5">referral code</p>
            <p className="font-mono-token font-bold text-sm text-primary">{profile.referral_code}</p>
          </div>
          <button onClick={copyReferral} className="p-2 rounded-lg bg-foreground/5 active:scale-95 transition-transform">
            {copied ? <Check size={16} className="text-accent" /> : <Copy size={16} className="text-muted-foreground" />}
          </button>
        </motion.div>
      )}

      {/* ZappCoin Balance */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15 }}
        className="glass-card rounded-2xl p-4 mb-6 flex items-center justify-between cursor-pointer"
        onClick={() => navigate("/earn")}>
        <div className="flex items-center gap-2">
          <Coins size={18} className="text-accent" />
          <span className="text-sm font-semibold">{coinBalance.toLocaleString()} ZappCoins</span>
        </div>
        <ChevronRight size={16} className="text-muted-foreground" />
      </motion.div>

      <QRScanner open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleQRScan} />
      <SendMoneySheet open={sendOpen} onClose={() => { setSendOpen(false); setSendToUser(""); }} prefillUsername={sendToUser} />
    </div>
  );
}
