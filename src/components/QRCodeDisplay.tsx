import { QRCodeSVG } from "qrcode.react";
import { useProfile } from "@/lib/store";
import { Share2, Copy, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function QRCodeDisplay() {
  const profile = useProfile();
  const [copied, setCopied] = useState(false);

  if (!profile?.username) return null;

  const qrValue = JSON.stringify({
    app: "zapp",
    username: profile.username,
    name: profile.full_name || undefined,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(`zapp://pay/${profile.username}`);
    setCopied(true);
    toast.success("Payment link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: "Pay me on Zapp",
        text: `Send money to @${profile.username} on Zapp`,
        url: `zapp://pay/${profile.username}`,
      });
    } else {
      handleCopy();
    }
  };

  return (
    <div className="glass-card rounded-2xl p-6 text-center">
      <p className="text-xs text-muted-foreground uppercase tracking-widest mb-4">my zapp pay</p>

      {/* Branded QR container */}
      <div className="relative inline-block mb-4">
        <div className="bg-white rounded-2xl p-4 relative">
          <QRCodeSVG
            value={qrValue}
            size={180}
            level="M"
            fgColor="#0B0B0F"
            bgColor="#ffffff"
          />
          {/* Center logo overlay */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-10 h-10 rounded-xl bg-[#0B0B0F] flex items-center justify-center shadow-lg">
              <span className="text-sm font-extrabold text-white tracking-tight">Z</span>
            </div>
          </div>
        </div>
        {/* Gradient border glow */}
        <div className="absolute -inset-[2px] rounded-[18px] bg-gradient-to-br from-primary via-secondary to-accent -z-10 opacity-60 blur-[1px]" />
      </div>

      <p className="text-sm font-bold mb-0.5">@{profile.username}</p>
      <p className="text-xs text-muted-foreground mb-4">Scan to pay me instantly</p>

      <div className="flex gap-2 justify-center">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-foreground/5 text-sm font-semibold active:scale-95 transition-transform"
        >
          {copied ? <Check size={14} className="text-accent" /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy Link"}
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-primary/10 text-primary text-sm font-semibold active:scale-95 transition-transform"
        >
          <Share2 size={14} /> Share
        </button>
      </div>
    </div>
  );
}
