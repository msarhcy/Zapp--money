import { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { motion, AnimatePresence } from "framer-motion";
import { X, ScanLine, Camera, CameraOff } from "lucide-react";
import ZappButton from "@/components/ZappButton";

interface QRScannerProps {
  open: boolean;
  onClose: () => void;
  onScan: (username: string) => void;
}

function parseZappQR(raw: string): string | null {
  // Support zapp://pay/{username} format
  const match = raw.match(/^zapp:\/\/pay\/(.+)$/);
  if (match) return match[1];

  // Support JSON payload: { app: "zapp", username: "..." }
  try {
    const obj = JSON.parse(raw);
    if (obj?.app === "zapp" && obj?.username) return obj.username;
  } catch {}

  return null;
}

export default function QRScanner({ open, onClose, onScan }: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {}
      scannerRef.current = null;
    }
    setStarted(false);
  }, []);

  const startScanner = useCallback(async () => {
    if (!open || started) return;
    setError(null);

    try {
      const scanner = new Html5Qrcode("zapp-qr-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const username = parseZappQR(decodedText);
          if (username) {
            stopScanner();
            onScan(username);
          } else {
            setError("Not a valid Zapp QR code");
            setTimeout(() => setError(null), 2000);
          }
        },
        () => {}
      );
      setStarted(true);
    } catch (err: any) {
      if (err?.message?.includes("Permission")) {
        setError("Camera access denied. Please allow camera access in your browser settings.");
      } else {
        setError("Could not start camera. Please try again.");
      }
    }
  }, [open, started, onScan, stopScanner]);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(startScanner, 300);
      return () => clearTimeout(timer);
    } else {
      stopScanner();
    }
    return () => { stopScanner(); };
  }, [open, startScanner, stopScanner]);

  const handleClose = () => {
    stopScanner();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-background flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-12 pb-4 shrink-0">
            <h2 className="text-lg font-bold tracking-tight">scan to pay</h2>
            <button onClick={handleClose} className="p-2 rounded-full hover:bg-foreground/5">
              <X size={20} className="text-muted-foreground" />
            </button>
          </div>

          {/* Scanner Area */}
          <div className="flex-1 flex flex-col items-center justify-center px-5">
            <div className="relative w-full max-w-[280px] aspect-square rounded-3xl overflow-hidden mb-6">
              {/* Branded corner frame */}
              <div className="absolute inset-0 z-10 pointer-events-none">
                {/* TL */}
                <div className="absolute top-0 left-0 w-12 h-12 border-t-[3px] border-l-[3px] border-primary rounded-tl-2xl" />
                {/* TR */}
                <div className="absolute top-0 right-0 w-12 h-12 border-t-[3px] border-r-[3px] border-primary rounded-tr-2xl" />
                {/* BL */}
                <div className="absolute bottom-0 left-0 w-12 h-12 border-b-[3px] border-l-[3px] border-accent rounded-bl-2xl" />
                {/* BR */}
                <div className="absolute bottom-0 right-0 w-12 h-12 border-b-[3px] border-r-[3px] border-accent rounded-br-2xl" />
                {/* Scan line animation */}
                <motion.div
                  className="absolute left-4 right-4 h-0.5 bg-gradient-to-r from-primary via-secondary to-accent rounded-full"
                  initial={{ top: "15%" }}
                  animate={{ top: ["15%", "85%", "15%"] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>

              <div id="zapp-qr-reader" className="w-full h-full bg-foreground/5 rounded-3xl" />

              {error && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                  <div className="text-center">
                    <CameraOff size={32} className="text-destructive mx-auto mb-3" />
                    <p className="text-sm text-destructive font-medium">{error}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-1">Point at a Zapp QR code</p>
              <p className="text-xs text-muted-foreground/60">Only Zapp payment QR codes are accepted</p>
            </div>
          </div>

          {/* Bottom branding */}
          <div className="shrink-0 pb-12 pt-4 text-center">
            <p className="text-xs text-muted-foreground/40 tracking-widest uppercase">powered by zapp</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
