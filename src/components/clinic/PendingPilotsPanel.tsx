import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Rocket,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_NOTIFICATIONS_QUERY_KEY } from "@/lib/admin-notifications";
import { type PendingPilotItem } from "@/lib/pilot-setup";
import { approvePilotSetupFn, rejectPilotSetupFn } from "@/lib/pilot-setup.functions";

type ApprovedPilotHandover = {
  clinicName: string;
  contactName: string;
  contactEmail: string;
  adminPortalUrl: string;
  staffPortalUrl: string;
  bookingUrl: string;
  whatsappHandoverUrl: string | null;
  emailSent: boolean;
  adminAccountAssigned: boolean;
};

export function PendingPilotsPanel({ items }: { items: PendingPilotItem[] }) {
  const queryClient = useQueryClient();
  const approve = useServerFn(approvePilotSetupFn);
  const reject = useServerFn(rejectPilotSetupFn);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approvedHandover, setApprovedHandover] = useState<ApprovedPilotHandover | null>(null);
  const [copiedKey, setCopiedKey] = useState<"booking" | "admin" | null>(null);

  if (items.length === 0 && !approvedHandover) return null;

  const handleApprove = async (item: PendingPilotItem) => {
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
        contactName: res.contactName,
        contactEmail: res.contactEmail,
        adminPortalUrl: res.adminPortalUrl,
        staffPortalUrl: res.staffPortalUrl,
        bookingUrl: res.bookingUrl,
        whatsappHandoverUrl: res.whatsappHandoverUrl,
        emailSent: res.emailSent,
        adminAccountAssigned: res.adminAccountAssigned,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clinics"] }),
        queryClient.invalidateQueries({ queryKey: ["clinics", item.clinicId] }),
        queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY }),
      ]);
      toast.success(`Approved pilot for ${res.clinicName} — AI assistant is now live!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve pilot.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item: PendingPilotItem) => {
    setBusyId(item.clinicId);
    try {
      await reject({
        data: {
          clinicId: item.clinicId,
          reason: rejectReason.trim() || undefined,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      setRejectingId(null);
      setRejectReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clinics"] }),
        queryClient.invalidateQueries({ queryKey: ["clinics", item.clinicId] }),
        queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATIONS_QUERY_KEY }),
      ]);
      toast.success(`Rejected pilot request for ${item.clinicName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reject pilot.");
    } finally {
      setBusyId(null);
    }
  };

  const copyLink = async (url: string, key: "booking" | "admin") => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      toast.success(key === "booking" ? "Live booking link copied" : "Admin portal link copied");
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  return (
    <section
      id="pending-pilots"
      aria-label="Pending pilot approvals"
      className="scroll-mt-24 space-y-3 rounded-xl border border-amber-500/50 bg-amber-500/8 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Rocket className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-semibold">
            Pilot Assistant Approvals
          </h2>
          <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white">
            {items.length} awaiting approval
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          Self-serve portals are live; AI channels stay paused until you approve
        </span>
      </div>

      {approvedHandover && (
        <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Pilot approved &amp; activated for {approvedHandover.clinicName} (
              {approvedHandover.contactName})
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
            {approvedHandover.emailSent && approvedHandover.contactEmail
              ? `Activation email with live booking & portal links sent to ${approvedHandover.contactEmail}.`
              : `Share the live booking & portal links below with ${approvedHandover.contactName}.`}{" "}
            {approvedHandover.adminAccountAssigned
              ? "Their studio account was also granted clinic admin access."
              : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => void copyLink(approvedHandover.bookingUrl, "booking")}
            >
              {copiedKey === "booking" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === "booking" ? "Copied Booking Link" : "Copy Booking Link"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => void copyLink(approvedHandover.adminPortalUrl, "admin")}
            >
              {copiedKey === "admin" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === "admin" ? "Copied Admin Link" : "Copy Admin Link"}
            </Button>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <a href={approvedHandover.bookingUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                Open Booking Page
              </a>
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

      <div className="space-y-2.5">
        {items.map((item) => {
          const isBusy = busyId === item.clinicId;
          const isRejectOpen = rejectingId === item.clinicId;
          return (
            <div
              key={item.clinicId}
              className="space-y-3 rounded-lg border border-border bg-card p-3.5"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/clinics/$id"
                      params={{ id: item.clinicId }}
                      className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {item.clinicName}
                    </Link>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {item.shortCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      <Clock3 className="h-3 w-3" />
                      Pending Approval
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    Submitted by{" "}
                    <strong className="text-foreground">{item.pilot.submitted_by_name}</strong> (
                    {item.pilot.submitted_by_role}) ·{" "}
                    {new Date(item.pilot.submitted_at).toLocaleString()}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-muted-foreground">
                    {item.pilot.submitted_by_email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {item.pilot.submitted_by_email}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {item.pilot.submitted_by_phone || item.clinicPhone}
                    </span>
                    {item.clinicAddress && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        <span className="line-clamp-1">{item.clinicAddress}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="ghost">
                    <Link to="/clinics/$id/edit" params={{ id: item.clinicId }}>
                      Review details
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => {
                      setRejectingId(isRejectOpen ? null : item.clinicId);
                      setRejectReason("");
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    loading={isBusy && !isRejectOpen}
                    loadingLabel="Approving…"
                    disabled={isBusy}
                    onClick={() => void handleApprove(item)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Go Live
                  </Button>
                </div>
              </div>

              {isRejectOpen && (
                <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 sm:flex-row sm:items-center">
                  <Input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Optional rejection reason (shared with clinic owner)…"
                    className="h-9 flex-1 text-xs"
                    maxLength={400}
                  />
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectingId(null);
                        setRejectReason("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      loading={isBusy}
                      loadingLabel="Rejecting…"
                      onClick={() => void handleReject(item)}
                    >
                      Confirm Reject
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
