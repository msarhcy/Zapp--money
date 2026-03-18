import { useState } from "react";
import { Bell, Shield, UserPlus, LogOut, ChevronRight, Coins, Copy, Check, Pencil, X } from "lucide-react";
import { motion } from "framer-motion";
import { useProfile, useCoinWallet } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import ZappButton from "@/components/ZappButton";
import QRCodeDisplay from "@/components/QRCodeDisplay";

const menuItems = [
  { icon: Bell, label: "Notifications", color: "text-secondary", path: "/notifications" },
  { icon: Shield, label: "Security", color: "text-accent", path: "" },
  { icon: UserPlus, label: "Invite Friends", color: "text-primary", path: "" },
];

export default function Profile() {
  const profile = useProfile();
  const { coinBalance } = useCoinWallet();
  const { signOut, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showQR, setShowQR] = useState(false);

  const startEditing = () => {
    setFullName(profile?.full_name || "");
    setUsername(profile?.username || "");
    setPhoneNumber(profile?.phone_number || "");
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName || null,
          username: username || null,
          phone_number: phoneNumber || null,
        })
        .eq("user_id", user!.id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      toast.success("Profile updated!");
      setEditing(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const copyReferral = () => {
    if (profile?.referral_code) {
      navigator.clipboard.writeText(profile.referral_code);
      setCopied(true);
      toast.success("Referral code copied!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const initial = (profile?.full_name?.[0] || profile?.username?.[0] || "Z").toUpperCase();

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">profile</h1>

      {editing ? (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="glass-card rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-sm">edit profile</h2>
            <button onClick={() => setEditing(false)} className="p-1 rounded-full hover:bg-foreground/5">
              <X size={18} className="text-muted-foreground" />
            </button>
          </div>
          <div className="space-y-3">
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name"
              className="w-full h-12 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium text-sm" />
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username"
              className="w-full h-12 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium text-sm" />
            <input type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="Phone number"
              className="w-full h-12 bg-foreground/5 rounded-lg px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium text-sm" />
            <ZappButton onClick={handleSave} loading={saving}>Save Changes</ZappButton>
          </div>
        </motion.div>
      ) : (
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
          <button onClick={startEditing} className="p-2 rounded-lg bg-foreground/5">
            <Pencil size={16} className="text-muted-foreground" />
          </button>
        </motion.div>
      )}

      {/* QR Code Section */}
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.05 }}
        className="mb-4">
        <button onClick={() => setShowQR(!showQR)}
          className="w-full glass-card rounded-2xl p-4 flex items-center justify-between text-left">
          <span className="text-sm font-semibold">My QR Code</span>
          <ChevronRight size={16} className={`text-muted-foreground transition-transform ${showQR ? "rotate-90" : ""}`} />
        </button>
        {showQR && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="mt-2">
            <QRCodeDisplay />
          </motion.div>
        )}
      </motion.div>

      {/* Referral Code */}
      {profile?.referral_code && (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }}
          className="glass-card rounded-2xl p-4 mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-0.5">referral code</p>
            <p className="font-mono-token font-bold text-sm text-primary">{profile.referral_code}</p>
          </div>
          <button onClick={copyReferral} className="p-2 rounded-lg bg-foreground/5">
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

      <div className="glass-card rounded-2xl divide-y divide-foreground/5">
        {menuItems.map((item) => (
          <button key={item.label} onClick={() => item.path && navigate(item.path)}
            className="flex items-center gap-3 w-full px-5 py-4 text-left">
            <item.icon size={18} className={item.color} />
            <span className="flex-1 text-sm font-semibold">{item.label}</span>
            <ChevronRight size={16} className="text-muted-foreground" />
          </button>
        ))}
      </div>
      <button onClick={handleLogout} className="flex items-center gap-3 w-full mt-4 glass-card rounded-2xl px-5 py-4 text-left">
        <LogOut size={18} className="text-destructive" />
        <span className="text-sm font-semibold text-destructive">Logout</span>
      </button>
    </div>
  );
}
