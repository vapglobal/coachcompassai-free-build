import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { buildShareLink } from "@/lib/shareLinks";
import { cn } from "@/lib/utils";

/**
 * The "share the app" QR code for public pages (the website and /get). It carries no sharer code and no team
 * code: scanning it opens /get, tagged so Google Analytics shows which page the scan came from.
 */
export function AppShareQr({ surface, className }: { surface: "landing" | "get_page"; className?: string }) {
  const qrLink = buildShareLink({ kind: "app_share", source: "qr", surface });
  const copyLink = buildShareLink({ kind: "app_share", source: surface, surface });
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyLink);
      setCopied(true);
      trackEvent("share", { method: "copy", content_type: "app_share", share_content: surface });
    } catch { /* clipboard blocked: the code is still on screen to scan */ }
  };

  return (
    <div data-testid="app-share-qr" className={cn("flex flex-col items-center gap-3 text-center", className)}>
      <div data-qr-value={qrLink} className="w-full max-w-[200px] rounded-xl border bg-white p-3">
        <QRCodeSVG
          value={qrLink}
          size={512}
          level="M"
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#000000"
          title="QR code to get CoachCompass"
          className="h-auto w-full"
        />
      </div>
      <div>
        <p className="font-semibold">Scan to get CoachCompass</p>
        <p className="text-sm text-muted-foreground">Point a phone camera at the code. Handy for the parent next to you.</p>
      </div>
      <Button variant="outline" className="min-h-11 gap-2" onClick={() => void copy()}>
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
      </Button>
    </div>
  );
}
