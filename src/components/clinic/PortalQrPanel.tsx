import { QRCodeSVG } from "qrcode.react";
import { Copy, ExternalLink, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PortalQrCardItem = {
  key: string;
  role: "admin" | "staff";
  title: string;
  subtitle: string;
  url: string;
  badge?: string;
  openLabel: string;
};

export function PortalQrPanel({
  cards,
  onOpen,
}: {
  cards: PortalQrCardItem[];
  onOpen?: (item: PortalQrCardItem) => void;
}) {
  return (
    <div
      className={cn(
        "grid gap-4",
        cards.length > 1 ? "sm:grid-cols-2" : "mx-auto max-w-sm grid-cols-1",
      )}
    >
      {cards.map((item) => {
        const Icon = item.role === "admin" ? ShieldCheck : UserCheck;
        return (
          <div
            key={item.key}
            className="flex flex-col items-center rounded-2xl border border-border bg-card p-4 text-center shadow-sm"
          >
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <Icon className="h-4 w-4 text-primary" />
              {item.title}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
            <div className="mt-3 rounded-xl border border-border bg-white p-3">
              <QRCodeSVG value={item.url} size={156} level="M" />
            </div>
            {item.badge && (
              <p className="mt-2 font-mono text-xs font-medium text-primary">{item.badge}</p>
            )}
            <div className="mt-3 flex w-full gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  void navigator.clipboard.writeText(item.url);
                  toast.success(`${item.title} link copied`);
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy link
              </Button>
              {onOpen ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() => onOpen(item)}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {item.openLabel}
                </Button>
              ) : (
                <Button asChild variant="secondary" size="sm" className="flex-1">
                  <a href={item.url}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    {item.openLabel}
                  </a>
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
