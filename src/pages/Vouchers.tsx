import { useState } from "react";
import { motion } from "framer-motion";
import { ShoppingCart, Gamepad2, Tv, Check, Dices } from "lucide-react";
import { useWallet } from "@/lib/store";
import BottomSheet from "@/components/BottomSheet";
import ZappButton from "@/components/ZappButton";

const categories = [
  { id: "shopping", label: "Shopping", icon: ShoppingCart },
  { id: "gaming", label: "Gaming", icon: Gamepad2 },
  { id: "entertainment", label: "Entertainment", icon: Tv },
  { id: "betting", label: "Betting", icon: Dices },
];

interface Voucher {
  brand: string;
  category: string;
  amounts: number[];
  color: string;
}

const vouchers: Voucher[] = [
  { brand: "Takealot", category: "shopping", amounts: [100, 200, 500], color: "bg-blue-500/20 text-blue-400" },
  { brand: "Shoprite", category: "shopping", amounts: [50, 100, 200], color: "bg-red-500/20 text-red-400" },
  { brand: "Checkers", category: "shopping", amounts: [50, 100, 200], color: "bg-green-500/20 text-green-400" },
  { brand: "Steam", category: "gaming", amounts: [100, 200, 500], color: "bg-indigo-500/20 text-indigo-400" },
  { brand: "Xbox", category: "gaming", amounts: [100, 300, 500], color: "bg-emerald-500/20 text-emerald-400" },
  { brand: "PlayStation", category: "gaming", amounts: [100, 250, 500], color: "bg-blue-600/20 text-blue-400" },
  { brand: "Netflix", category: "entertainment", amounts: [99, 199, 299], color: "bg-red-600/20 text-red-400" },
  { brand: "Spotify", category: "entertainment", amounts: [60, 90, 120], color: "bg-green-600/20 text-green-400" },
  { brand: "Betway", category: "betting", amounts: [50, 100, 200], color: "bg-yellow-500/20 text-yellow-400" },
  { brand: "Hollywoodbets", category: "betting", amounts: [50, 100, 250], color: "bg-purple-500/20 text-purple-400" },
  { brand: "Supabets", category: "betting", amounts: [25, 50, 100], color: "bg-orange-500/20 text-orange-400" },
];

export default function Vouchers() {
  const wallet = useWallet();
  const [activeCategory, setActiveCategory] = useState("shopping");
  const [selected, setSelected] = useState<Voucher | null>(null);
  const [amount, setAmount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const filtered = vouchers.filter((v) => v.category === activeCategory);

  const handleBuy = async () => {
    if (!selected || !amount) return;
    setLoading(true);
    try {
      await wallet.addTransaction({ type: "voucher", description: `${selected.brand} Voucher`, amount });
      setSuccess(true);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const closeSheet = () => {
    setSelected(null);
    setAmount(0);
    setSuccess(false);
  };

  return (
    <div className="min-h-screen pb-24 px-5 pt-12">
      <h1 className="text-xl font-bold tracking-tight mb-6">vouchers</h1>
      <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar">
        {categories.map((cat) => (
          <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
            className={`flex items-center gap-1.5 px-4 h-10 rounded-lg font-semibold text-sm whitespace-nowrap transition-all ${
              activeCategory === cat.id ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-muted-foreground"
            }`}>
            <cat.icon size={14} />{cat.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {filtered.map((v, i) => (
          <motion.button key={v.brand} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ delay: i * 0.05 }} whileTap={{ scale: 0.95 }}
            onClick={() => { setSelected(v); setAmount(v.amounts[0]); }}
            className="glass-card rounded-2xl p-5 text-left">
            <div className={`w-10 h-10 rounded-xl ${v.color} flex items-center justify-center mb-3 font-bold text-sm`}>{v.brand[0]}</div>
            <p className="font-bold text-sm">{v.brand}</p>
            <p className="text-xs text-muted-foreground mt-0.5">from R{v.amounts[0]}</p>
          </motion.button>
        ))}
      </div>
      <BottomSheet open={!!selected} onClose={closeSheet} title={selected?.brand || ""}>
        {success ? (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-8">
            <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-accent" />
            </div>
            <h3 className="text-lg font-bold mb-1">voucher purchased!</h3>
            <p className="text-sm text-muted-foreground">R{amount} {selected?.brand} voucher</p>
            <ZappButton variant="ghost" className="mt-6" onClick={closeSheet}>done</ZappButton>
          </motion.div>
        ) : (
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-3 gap-2">
              {selected?.amounts.map((a) => (
                <button key={a} onClick={() => setAmount(a)}
                  className={`h-12 rounded-lg font-bold text-sm transition-all ${
                    amount === a ? "bg-primary text-primary-foreground" : "bg-foreground/5 text-foreground"
                  }`}>R{a}</button>
              ))}
            </div>
            <ZappButton onClick={handleBuy} loading={loading}>Buy R{amount} Voucher</ZappButton>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
