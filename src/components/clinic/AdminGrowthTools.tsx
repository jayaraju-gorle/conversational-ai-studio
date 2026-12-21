import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  MessageCircle,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ADMIN_NOTIFICATIONS_QUERY_KEY } from "@/lib/admin-notifications";
import { readClinicClaim, type ClinicClaimRequest } from "@/lib/clinic-claim";
import {
  approveClinicClaimFn,
  getDiscoveryStatusFn,
  rejectClinicClaimFn,
  runDiscoveryNowFn,
  updateDiscoverySettingsFn,
} from "@/lib/clinic-claim.functions";

export type PendingClaimItem = {
  clinicId: string;
  clinicName: string;
  shortCode: string;
  clinicPhone: string;
  request: ClinicClaimRequest;
};

export function extractPendingClaims(
  clinics: Array<{
    id: string;
    name: string;
    phone: string;
    test_code: string;
    call_settings: unknown;
  }>,
): PendingClaimItem[] {
  const out: PendingClaimItem[] = [];
  for (const c of clinics) {
    const claim = readClinicClaim(c.call_settings);
    if (claim.pending) {
      out.push({
        clinicId: c.id,
        clinicName: c.name,
        shortCode: c.test_code,
        clinicPhone: c.phone,
        request: claim.pending,
      });
    }
  }
  return out.sort((a, b) => b.request.submitted_at.localeCompare(a.request.submitted_at));
}

type ApprovedHandover = {
  clinicName: string;
  claimantName: string;
  claimantEmail: string;
  adminPortalUrl: string;
  staffPortalUrl: string;
  whatsappHandoverUrl: string | null;
  emailSent: boolean;
  adminAccountAssigned: boolean;
};

export function PendingClaimsPanel({ items }: { items: PendingClaimItem[] }) {
  const queryClient = useQueryClient();
  const approve = useServerFn(approveClinicClaimFn);
  const reject = useServerFn(rejectClinicClaimFn);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approvedHandover, setApprovedHandover] = useState<ApprovedHandover | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (items.length === 0 && !approvedHandover) return null;

  const handleApprove = async (item: PendingClaimItem) => {
    setBusyId(item.clinicId);
    try {
      const res = await approve({
        data: {
          clinicId: item.clinicId,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      setApprovedHandover({
        clinicName: res.clinicName,
        claimantName: res.claimantName,
        claimantEmail: res.claimantEmail,
        adminPortalUrl: res.adminPortalUrl,
        staffPortalUrl: res.staffPortalUrl,
        whatsappHandoverUrl: res.whatsappHandoverUrl,
        emailSent: res.emailSent,
        adminAccountAssigned: res.adminAccountAssigned,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clinics"] }),
        queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY }),
      ]);
      toast.success(`Approved claim for ${res.clinicName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve claim.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item: PendingClaimItem) => {
    setBusyId(item.clinicId);
    try {
      await reject({ data: { clinicId: item.clinicId } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clinics"] }),
        queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY }),
      ]);
      toast.success(`Dismissed claim request for ${item.clinicName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reject claim.");
    } finally {
      setBusyId(null);
    }
  };

  const copyAdminLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      toast.success("Admin portal link copied");
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  return (
    <section
      aria-label="Pending clinic claims"
      className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-semibold">
            Business Claim Requests ({items.length} pending)
          </h2>
        </div>
        <span className="text-xs text-muted-foreground">
          Admin 1-click verification before issuing portal access
        </span>
      </div>

      {approvedHandover && (
        <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Claim approved for {approvedHandover.clinicName} ({approvedHandover.claimantName})
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => setApprovedHandover(null)}
            >
              Dismiss
            </Button>
          </div>
          <p className="text-muted-foreground">
            {approvedHandover.emailSent && approvedHandover.claimantEmail
              ? `Welcome email with portal links sent to ${approvedHandover.claimantEmail}.`
              : !approvedHandover.claimantEmail
                ? `No email provided — share the admin portal link below with ${approvedHandover.claimantName} via WhatsApp.`
                : `Email delivery not configured — share the admin portal link below directly with ${approvedHandover.claimantName}.`}{" "}
            {approvedHandover.adminAccountAssigned
              ? "Existing studio account was also granted clinic admin access."
              : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => void copyAdminLink(approvedHandover.adminPortalUrl)}
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedUrl ? "Copied Admin Link" : "Copy Admin Portal Link"}
            </Button>
            {approvedHandover.whatsappHandoverUrl && (
              <Button asChild size="sm" className="h-8 text-xs">
                <a
                  href={approvedHandover.whatsappHandoverUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Send via WhatsApp
                </a>
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        {items.map((item) => {
          const isBusy = busyId === item.clinicId;
          return (
            <div
              key={`${item.clinicId}:${item.request.id}`}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{item.clinicName}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {item.shortCode}
                  </span>
                  {item.request.request_type === "update_or_remove" && (
                    <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
                      Update / Removal Request
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground">
                  <strong className="text-foreground">{item.request.claimant_name}</strong> (
                  {item.request.role}) · {item.request.phone}
                  {item.request.email ? ` · ${item.request.email}` : ""}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      item.request.phone_matches_listing
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {item.request.phone_matches_listing
                      ? "Phone matches Google listing"
                      : `Listed phone: ${item.clinicPhone || "—"}`}
                  </span>
                  {item.request.email_matches_website && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <Globe className="h-3 w-3" />
                      Email matches website domain
                    </span>
                  )}
                </div>
                {item.request.note && (
                  <p className="pt-0.5 text-muted-foreground">Note: {item.request.note}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => void handleReject(item)}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  loading={isBusy}
                  loadingLabel="Approving…"
                  onClick={() => void handleApprove(item)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AutoDiscoveryDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const getStatus = useServerFn(getDiscoveryStatusFn);
  const updateSettings = useServerFn(updateDiscoverySettingsFn);
  const runNow = useServerFn(runDiscoveryNowFn);

  const statusQuery = useQuery({
    queryKey: ["clinic-discovery-status"],
    enabled: open,
    queryFn: () => getStatus(),
  });

  const state = statusQuery.data?.state;
  const [limitInput, setLimitInput] = useState<string>("");

  const settingsMutation = useMutation({
    mutationFn: (payload: {
      enabled?: boolean;
      dailyLimit?: number;
      resetCursor?: boolean;
    }) => updateSettings({ data: payload }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["clinic-discovery-status"] });
      toast.success("Auto-discovery settings saved");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update discovery settings"),
  });

  const runMutation = useMutation({
    mutationFn: (dryRun: boolean) =>
      runNow({
        data: {
          limit: Number(limitInput) || state?.dailyLimit || 10,
          dryRun,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["clinic-discovery-status"] });
      void queryClient.invalidateQueries({ queryKey: ["clinics"] });
      toast.success(
        res.summary.dryRun
          ? `Dry run found ${res.summary.addedCount} new clinic(s) in ${res.summary.hubLabel}.`
          : `Added ${res.summary.addedCount} new clinic(s) in ${res.summary.hubLabel}.`,
      );
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Discovery run failed"),
  });

  const currentHub = state ? state.hubs[state.currentHubIndex] : null;
  const currentRadius = state ? state.radiiKm[state.currentRadiusIndex] : null;
  const summary = runMutation.data?.summary ?? state?.lastRunSummary ?? null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Sparkles className="h-4 w-4 text-primary" /> Auto-Discovery
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Daily Automated Clinic Discovery</DialogTitle>
          <DialogDescription>
            Automatically discovers qualified clinics from Google Places (10/day default), creates
            live claimable clinic pages, and pings IndexNow for search indexing.
          </DialogDescription>
        </DialogHeader>

        {statusQuery.isLoading || !state ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading scheduler state…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-medium ${
                  statusQuery.data?.placesApiConfigured
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                GOOGLE_PLACES_API_KEY:{" "}
                {statusQuery.data?.placesApiConfigured ? "Configured" : "Not set"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-medium ${
                  statusQuery.data?.cronSecretConfigured
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                Cron Auth: {statusQuery.data?.cronSecretConfigured ? "Configured" : "Not set"}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
              <div>
                <p className="text-sm font-medium">Daily scheduler enabled</p>
                <p className="text-xs text-muted-foreground">
                  Runs via GitHub Actions (08:00 IST) or Lovable Cron at{" "}
                  <code className="font-mono">/api/cron/discover-clinics</code>
                </p>
              </div>
              <Switch
                checked={state.enabled}
                disabled={settingsMutation.isPending}
                onCheckedChange={(enabled) => settingsMutation.mutate({ enabled })}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="daily-limit">Clinics per daily run (1–25)</Label>
                <div className="flex gap-2">
                  <Input
                    id="daily-limit"
                    type="number"
                    min={1}
                    max={25}
                    value={limitInput || String(state.dailyLimit)}
                    onChange={(e) => setLimitInput(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={settingsMutation.isPending}
                    onClick={() => {
                      const next = Math.max(1, Math.min(25, Number(limitInput) || state.dailyLimit));
                      settingsMutation.mutate({ dailyLimit: next });
                    }}
                  >
                    Save
                  </Button>
                </div>
              </div>
              <div className="space-y-1 rounded-lg border border-border bg-card p-3 text-xs">
                <p className="font-medium text-foreground">Current Expansion Cursor</p>
                <p className="text-muted-foreground">
                  Hub {state.currentHubIndex + 1}/{state.hubs.length}:{" "}
                  <strong className="text-foreground">{currentHub?.label ?? "—"}</strong> (
                  {currentRadius ?? 2} km)
                </p>
                <p className="text-muted-foreground">
                  Total auto-added: <strong className="text-foreground">{state.totalAddedAllTime}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                loading={runMutation.isPending}
                loadingLabel="Discovering…"
                disabled={!statusQuery.data?.placesApiConfigured}
                onClick={() => runMutation.mutate(false)}
              >
                <Play className="h-3.5 w-3.5" />
                Run Batch Now
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={runMutation.isPending || !statusQuery.data?.placesApiConfigured}
                onClick={() => runMutation.mutate(true)}
              >
                Dry-Run Preview
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={settingsMutation.isPending}
                onClick={() => settingsMutation.mutate({ resetCursor: true })}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset Cursor
              </Button>
            </div>

            {summary && (
              <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">
                    Last Run {summary.dryRun ? "(Dry-Run Preview)" : ""}
                  </p>
                  <span className="text-muted-foreground">
                    {new Date(summary.ranAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  Added <strong className="text-foreground">{summary.addedCount}</strong> · Skipped{" "}
                  {summary.skippedCount} · Area: {summary.hubLabel} ({summary.radiusKm} km)
                </p>
                {summary.addedClinics.length > 0 && (
                  <ul className="max-h-40 space-y-1 overflow-y-auto border-t border-border pt-2">
                    {summary.addedClinics.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {c.name}{" "}
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({c.shortCode})
                          </span>
                        </span>
                        {!summary.dryRun && c.bookingUrl && (
                          <a
                            href={c.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-primary hover:underline"
                          >
                            Page <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
