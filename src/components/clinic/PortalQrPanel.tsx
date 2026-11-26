import { QRCodeSVG } from "qrcode.react";
import { CalendarCheck, Copy, ExternalLink, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PortalQrCardItem = {
  key: string;
  role: "admin" | "staff" | "patient";
  title: string;
  subtitle: string;
  url: string;
  badge?: string;
  openLabel: string;
};

const ROLE_ICONS = { admin: ShieldCheck, staff: UserCheck, patient: CalendarCheck } as const;

export function PortalQrPanel({ cards }: { cards: PortalQrCardItem[] }) {
  const isThreeCol = cards.length > 2;
  return (
    <div
      className={cn(
        "grid gap-4",
        isThreeCol
          ? "sm:grid-cols-2 lg:grid-cols-3"
          : cards.length > 1
            ? "sm:grid-cols-2"
            : "mx-auto max-w-sm grid-cols-1",
      )}
    >
      {cards.map((item) => {
        const Icon = ROLE_ICONS[item.role];
        return (
          <div
            key={item.key}
            className="flex h-full flex-col items-center overflow-hidden rounded-2xl border border-border bg-card p-4 text-center shadow-sm"
          >
            <div className="flex items-center justify-center gap-1.5 text-sm font-semibold">
              <Icon className="h-4 w-4 shrink-0 text-primary" />
              <span>{item.title}</span>
            </div>
            <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
              {item.subtitle}
            </p>
            <div className="mt-3 rounded-xl border border-border bg-white p-2.5">
              <QRCodeSVG value={item.url} size={isThreeCol ? 144 : 156} level="M" />
            </div>
            {item.badge && (
              <p className="mt-2 font-mono text-xs font-medium text-primary">{item.badge}</p>
            )}
            <div
              className={cn(
                "mt-3 flex w-full gap-2",
                isThreeCol ? "flex-col" : "flex-row",
              )}
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full min-w-0 flex-1"
                onClick={() => {
                  void navigator.clipboard.writeText(item.url);
                  toast.success(`${item.title} link copied`);
                }}
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Copy link</span>
              </Button>
              <Button asChild variant="secondary" size="sm" className="w-full min-w-0 flex-1">
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.openLabel}</span>
                </a>
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
