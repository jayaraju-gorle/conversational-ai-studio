import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  QrCode,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SHARE_STEPS = [
  {
    icon: MapPin,
    title: "Google Maps",
    text: "Google Business Profile → Edit profile → Booking link. Patients see a Book button on your listing.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp Business",
    text: "Add it to your profile website field and your greeting / away message.",
  },
  {
    icon: Sparkles,
    title: "ChatGPT, Gemini & AI search",
    text: "Already published for AI assistants — keeping one link everywhere helps them recommend you.",
  },
] as const;

/** Admin-only card that makes the clinic's single public booking page easy to open, copy and share. */
export function BookingPageCard({ url, clinicName }: { url: string; clinicName: string }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const displayUrl = url.replace(/^https?:\/\//, "");
  const shareText = `Book an appointment at ${clinicName} anytime, 24/7: ${url}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Booking link copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy the link. Please copy it manually.");
    }
  }

  return (
    <section
      aria-labelledby="booking-page-heading"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <CalendarCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="booking-page-heading" className="text-sm font-semibold">
              Patient booking page
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Live 24/7
            </span>
          </div>
          <button
            type="button"
            onClick={() => void copy()}
            title="Copy booking link"
            className="mt-1 block max-w-full truncate text-left font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            {displayUrl}
          </button>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={() => void copy()}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button asChild size="sm" className="flex-1 sm:flex-none">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
          </Button>
        </div>
      </div>

      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <span>Share with patients — QR code, WhatsApp &amp; Google Maps</span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-xl border border-border bg-white p-3">
              <QRCodeSVG value={url} size={132} level="M" />
            </div>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <QrCode className="h-3 w-3" />
              Print for your reception desk
            </p>
          </div>
          <div className="space-y-3">
            <Button asChild size="sm" variant="secondary" className="w-full sm:w-auto">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Share on WhatsApp
              </a>
            </Button>
            <ul className="space-y-2.5">
              {SHARE_STEPS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 text-xs">
                    <p className="font-medium text-foreground">{title}</p>
                    <p className="mt-0.5 text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
