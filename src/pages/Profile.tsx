import { Bell, Shield, UserPlus, LogOut, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useProfile } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useNavigate } from "react-router-dom";

const menuItems = [
  { icon: Bell, label: "Notifications", color: "text-secondary" },
  { icon: Shield, label: "Security", color: "text-accent" },
  { icon: UserPlus, label: "Invite Friends", color: "text-primary" },
];

export default function Profile() {
  const profile = useProfile();
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const initial = (profile?.full_name?.[0] || profile?.username?.[0] || "Z").toUpperCase();

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">profile</h1>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="glass-card rounded-2xl p-6 flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center">
          <span className="text-xl font-bold text-primary">{initial}</span>
        </div>
        <div>
          <p className="font-bold">{profile?.full_name || "User"}</p>
          <p className="text-sm text-muted-foreground">@{profile?.username || "user"}</p>
          <p className="text-xs text-muted-foreground">{profile?.phone_number || ""}</p>
        </div>
      </motion.div>
      <div className="glass-card rounded-2xl divide-y divide-foreground/5">
        {menuItems.map((item) => (
          <button key={item.label} className="flex items-center gap-3 w-full px-5 py-4 text-left">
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
