import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bell, BellRing, CheckCircle2, Inbox, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  formatNotificationsAriaLabel,
  formatRelativeAge,
  type AdminNotificationsSummary,
} from "@/lib/admin-notifications";
import { cn } from "@/lib/utils";

const MAX_PREVIEW_ITEMS = 5;

export function AdminNotificationBell({
  summary,
  className,
}: {
  summary: AdminNotificationsSummary;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const hasPending = summary.totalCount > 0;
  const ariaLabel = formatNotificationsAriaLabel(summary);
  const badgeText = summary.totalCount > 99 ? "99+" : String(summary.totalCount);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={hasPending ? "outline" : "ghost"}
          size="sm"
          aria-label={ariaLabel}
          title={ariaLabel}
          className={cn(
            "relative h-9 gap-1.5 px-2.5",
            hasPending &&
              "border-amber-500/50 bg-amber-500/10 text-foreground hover:bg-amber-500/15",
            className,
          )}
        >
          {hasPending ? (
            <BellRing className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          ) : (
            <Bell className="h-4 w-4 text-muted-foreground" />
          )}
          {hasPending && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-bold leading-none text-destructive-foreground shadow-xs">
              {badgeText}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Super Admin Action Queue</p>
            <p className="text-xs text-muted-foreground">
              {hasPending
                ? `${summary.totalCount} ${summary.totalCount === 1 ? "item" : "items"} awaiting your action`
                : "No pending pilot approvals or new leads"}
            </p>
          </div>
          {hasPending && (
            <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
              {summary.totalCount}
            </span>
          )}
        </div>

        <div className="max-h-[70vh] divide-y divide-border overflow-y-auto">
          {/* Path 1: Self-Serve Pilot Requests (Review & Approve) */}
          <section aria-label="Pilot requests awaiting approval" className="p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Rocket className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  Pilot Requests · Review &amp; Approve
                </h3>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  summary.pendingPilotsCount > 0
                    ? "bg-amber-600 text-white"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {summary.pendingPilotsCount}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Self-serve clinics that submitted details and started a pilot
            </p>

            {summary.pendingPilotsCount === 0 ? (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                No pilot requests pending approval.
              </p>
            ) : (
              <div className="mt-2.5 space-y-1.5">
                {summary.pendingPilots.slice(0, MAX_PREVIEW_ITEMS).map((item) => (
                  <Link
                    key={item.clinicId}
                    to="/businesses"
                    hash="pending-pilots"
                    onClick={() => setOpen(false)}
                    className="block rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 transition-colors hover:border-amber-500/60 hover:bg-amber-500/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {item.clinicName}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatRelativeAge(item.pilot.submitted_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {item.pilot.submitted_by_name} ·{" "}
                      {item.pilot.submitted_by_phone || item.clinicPhone}
                    </p>
                  </Link>
                ))}
                <Link
                  to="/businesses"
                  hash="pending-pilots"
                  onClick={() => setOpen(false)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline dark:text-amber-300"
                >
                  Review &amp; approve{" "}
                  {summary.pendingPilotsCount > MAX_PREVIEW_ITEMS
                    ? `all ${summary.pendingPilotsCount} pilot requests`
                    : "in Businesses CRM"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </section>

          {/* Path 2: New Leads (Manual Support Needed) */}
          <section aria-label="New leads needing manual support" className="p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Inbox className="h-4 w-4 shrink-0 text-primary" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  New Leads · Manual Support
                </h3>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  summary.newLeadsCount > 0
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {summary.newLeadsCount}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Inquiries from Contact us or Mirai chat requesting manual help
            </p>

            {summary.newLeadsCount === 0 ? (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                No new leads awaiting manual support.
              </p>
            ) : (
              <div className="mt-2.5 space-y-1.5">
                {summary.newLeads.slice(0, MAX_PREVIEW_ITEMS).map((lead) => (
                  <Link
                    key={lead.id}
                    to="/leads"
                    search={{ tab: "leads", type: "lead", status: "new" }}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 transition-colors hover:border-primary/50 hover:bg-primary/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {lead.company?.trim() ? `${lead.name} · ${lead.company}` : lead.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatRelativeAge(lead.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {lead.interest?.trim() || lead.phone || lead.email}
                    </p>
                  </Link>
                ))}
                <Link
                  to="/leads"
                  search={{ tab: "leads", type: "lead", status: "new" }}
                  onClick={() => setOpen(false)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Open{" "}
                  {summary.newLeadsCount > MAX_PREVIEW_ITEMS
                    ? `all ${summary.newLeadsCount} new leads`
                    : "new leads queue"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </section>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function AdminActionBanner({ summary }: { summary: AdminNotificationsSummary }) {
  if (summary.totalCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Super admin pending actions"
      className="border-b border-amber-500/35 bg-amber-500/10"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground sm:text-sm">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-600" />
          </span>
          <BellRing className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <span>
            Action required ({summary.totalCount}):
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary.pendingPilotsCount > 0 && (
            <Link
              to="/businesses"
              hash="pending-pilots"
              className="inline-flex min-h-8 items-center gap-2 rounded-full border border-amber-600/40 bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-700"
            >
              <Rocket className="h-3.5 w-3.5 shrink-0" />
              <span>
                {summary.pendingPilotsCount} Pilot{" "}
                {summary.pendingPilotsCount === 1 ? "request" : "requests"} to approve
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          )}

          {summary.newLeadsCount > 0 && (
            <Link
              to="/leads"
              search={{ tab: "leads", type: "lead", status: "new" }}
              className="inline-flex min-h-8 items-center gap-2 rounded-full border border-primary/40 bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <Inbox className="h-3.5 w-3.5 shrink-0" />
              <span>
                {summary.newLeadsCount} New{" "}
                {summary.newLeadsCount === 1 ? "lead" : "leads"} needing manual support
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
