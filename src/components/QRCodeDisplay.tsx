import { QRCodeSVG } from "qrcode.react";
import { useProfile } from "@/lib/store";
import { Share2, Copy, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function QRCodeDisplay() {
  const profile = useProfile();
  const [copied, setCopied] = useState(false);

  if (!profile?.username) return null;

  const qrValue = `zapp://pay/${profile.username}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(qrValue);
    setCopied(true);
    toast.success("QR link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: "Pay me on Zapp", text: `Send money to @${profile.username} on Zapp`, url: qrValue });
    } else {
      handleCopy();
    }
  };

  return (
    <div className="glass-card rounded-2xl p-6 text-center">
      <p className="text-xs text-muted-foreground uppercase tracking-widest mb-4">my qr code</p>
      <div className="bg-white rounded-xl p-4 inline-block mb-4">
        <QRCodeSVG value={qrValue} size={180} level="M" />
      </div>
      <p className="text-sm font-semibold mb-1">@{profile.username}</p>
      <p className="text-xs text-muted-foreground mb-4">Scan to send me money</p>
      <div className="flex gap-2 justify-center">
        <button onClick={handleCopy} className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-foreground/5 text-sm font-semibold">
          {copied ? <Check size={14} className="text-accent" /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button onClick={handleShare} className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-primary/10 text-primary text-sm font-semibold">
          <Share2 size={14} /> Share
        </button>
      </div>
    </div>
  );
}
