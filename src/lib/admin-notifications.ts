import type { ClinicCrmData, LeadStage } from "@/lib/business-crm";
import { extractPendingPilots, type PendingPilotItem } from "@/lib/pilot-setup";

export const ADMIN_NOTIFICATIONS_QUERY_KEY = ["admin-notifications"] as const;

export type ActionableLeadItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  interest: string | null;
  status: string;
  created_at: string;
};

export type AdminNotificationsSummary = {
  pendingPilots: PendingPilotItem[];
  newLeads: ActionableLeadItem[];
  pendingPilotsCount: number;
  newLeadsCount: number;
  totalCount: number;
};

export const EMPTY_ADMIN_NOTIFICATIONS: AdminNotificationsSummary = {
  pendingPilots: [],
  newLeads: [],
  pendingPilotsCount: 0,
  newLeadsCount: 0,
  totalCount: 0,
};

/**
 * Resolves the effective CRM stage for an inbound row from the `leads` table.
 * Respects saved CRM metadata first, and falls back to `leads.status` so status
 * updates made in `/leads` stay reflected in Businesses CRM.
 */
export function resolveInboundLeadStage(
  leadStatus: string,
  meta?: ClinicCrmData | null,
): LeadStage {
  if (meta?.stage) return meta.stage;
  if (leadStatus === "contacted") return "contacted";
  if (leadStatus === "closed") return "paused";
  return "new";
}

/**
 * Maps a Businesses CRM stage back to the `leads.status` column so actions taken
 * in Businesses CRM (stage changes, outreach, auto-onboard) immediately update the
 * lead status and super admin notification counts.
 */
export function stageToLeadStatus(stage: LeadStage): "new" | "contacted" | "closed" {
  if (stage === "new") return "new";
  if (stage === "paused") return "closed";
  return "contacted";
}

/**
 * Maps a `leads.status` change in `/leads` to a CRM stage when syncing existing
 * `crm_inbound_lead_meta` entries, preserving advanced stages on `"contacted"`.
 */
export function leadStatusToStage(status: string, currentStage?: LeadStage): LeadStage {
  if (status === "new") return "new";
  if (status === "closed") return "paused";
  if (
    currentStage === "demo_sent" ||
    currentStage === "pilot_live" ||
    currentStage === "active"
  ) {
    return currentStage;
  }
  return "contacted";
}

/**
 * Returns true when an inbound lead is still unactioned and awaiting super admin
 * manual support. Checks both `leads.status` and any Businesses CRM metadata so
 * leads already worked in either view never inflate notification badges.
 */
export function isLeadAwaitingAction(
  lead: Pick<ActionableLeadItem, "id" | "status">,
  inboundMetaMap?: Record<string, ClinicCrmData>,
): boolean {
  if (lead.status !== "new") return false;
  const meta = inboundMetaMap?.[lead.id];
  if (meta && meta.stage !== "new") return false;
  return true;
}

export function extractActionableLeads(
  leads: ActionableLeadItem[],
  inboundMetaMap?: Record<string, ClinicCrmData>,
): ActionableLeadItem[] {
  return leads
    .filter((lead) => isLeadAwaitingAction(lead, inboundMetaMap))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function buildAdminNotificationsSummary(params: {
  clinics: Array<{
    id: string;
    name: string;
    phone: string;
    address: string;
    test_code: string;
    call_settings: unknown;
  }>;
  leads: ActionableLeadItem[];
  inboundMetaMap?: Record<string, ClinicCrmData>;
}): AdminNotificationsSummary {
  const pendingPilots = extractPendingPilots(params.clinics);
  const newLeads = extractActionableLeads(params.leads, params.inboundMetaMap);
  return {
    pendingPilots,
    newLeads,
    pendingPilotsCount: pendingPilots.length,
    newLeadsCount: newLeads.length,
    totalCount: pendingPilots.length + newLeads.length,
  };
}

export function formatRelativeAge(isoDate: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return "";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function formatNotificationsAriaLabel(summary: AdminNotificationsSummary): string {
  if (summary.totalCount === 0) {
    return "Super admin notifications: all caught up";
  }
  const parts: string[] = [];
  if (summary.pendingPilotsCount > 0) {
    parts.push(
      `${summary.pendingPilotsCount} pilot ${summary.pendingPilotsCount === 1 ? "request" : "requests"} awaiting approval`,
    );
  }
  if (summary.newLeadsCount > 0) {
    parts.push(
      `${summary.newLeadsCount} new ${summary.newLeadsCount === 1 ? "lead" : "leads"} needing manual support`,
    );
  }
  return `Super admin notifications: ${summary.totalCount} awaiting action (${parts.join(", ")})`;
}
