import { buildClinicSlug } from "@/lib/ai-booking";
import { normalizeWhatsAppDigits } from "@/lib/clinic-discovery";

export type PilotApprovalStatus = "pending_approval" | "approved" | "rejected";

export type ClinicPilotMeta = {
  status: PilotApprovalStatus;
  submitted_by_name: string;
  submitted_by_role: string;
  submitted_by_email: string;
  submitted_by_phone: string;
  submitted_by_user_id?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  rejection_reason?: string | null;
  utm_summary?: string | null;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Reads self-serve pilot approval metadata from `clinics.call_settings`.
 * Returns `null` for clinics created directly by admins or via auto-discovery.
 */
export function readClinicPilot(callSettings: unknown): ClinicPilotMeta | null {
  if (!isRecord(callSettings) || !isRecord(callSettings["pilot"])) {
    return null;
  }
  const raw = callSettings["pilot"];
  const rawStatus = raw["status"];
  const status: PilotApprovalStatus =
    rawStatus === "approved"
      ? "approved"
      : rawStatus === "rejected"
        ? "rejected"
        : rawStatus === "pending_approval"
          ? "pending_approval"
          : "pending_approval";

  return {
    status,
    submitted_by_name: str(raw["submitted_by_name"]),
    submitted_by_role: str(raw["submitted_by_role"]) || "Owner / Doctor",
    submitted_by_email: str(raw["submitted_by_email"]).toLowerCase(),
    submitted_by_phone: str(raw["submitted_by_phone"]),
    submitted_by_user_id: str(raw["submitted_by_user_id"]) || null,
    submitted_at: str(raw["submitted_at"]) || new Date().toISOString(),
    reviewed_at: str(raw["reviewed_at"]) || null,
    reviewed_by: str(raw["reviewed_by"]) || null,
    rejection_reason: str(raw["rejection_reason"]) || null,
    utm_summary: str(raw["utm_summary"]) || null,
  };
}

/** Merges pilot approval metadata into `clinics.call_settings` without disturbing other keys. */
export function mergeClinicPilot(
  callSettings: unknown,
  pilot: ClinicPilotMeta,
): Record<string, unknown> {
  const base = isRecord(callSettings) ? { ...callSettings } : {};
  return {
    ...base,
    pilot,
  };
}

/**
 * Returns whether a clinic's live AI assistant and public booking channels are active.
 * Legacy/admin-created clinics (no `pilot` metadata) and super-admin-approved pilots are active.
 * Self-serve pilots in `pending_approval` or `rejected` states stay inactive to protect infra cost.
 */
export function isPilotActive(callSettings: unknown): boolean {
  const pilot = readClinicPilot(callSettings);
  if (!pilot) return true;
  return pilot.status === "approved";
}

export type PendingPilotItem = {
  clinicId: string;
  clinicName: string;
  shortCode: string;
  clinicPhone: string;
  clinicAddress: string;
  pilot: ClinicPilotMeta;
};

export function extractPendingPilots(
  clinics: Array<{
    id: string;
    name: string;
    phone: string;
    address: string;
    test_code: string;
    call_settings: unknown;
  }>,
): PendingPilotItem[] {
  const out: PendingPilotItem[] = [];
  for (const c of clinics) {
    const pilot = readClinicPilot(c.call_settings);
    if (pilot && pilot.status === "pending_approval") {
      out.push({
        clinicId: c.id,
        clinicName: c.name,
        shortCode: c.test_code,
        clinicPhone: c.phone,
        clinicAddress: c.address,
        pilot,
      });
    }
  }
  return out.sort((a, b) => b.pilot.submitted_at.localeCompare(a.pilot.submitted_at));
}

export function buildPilotApprovalHandover(params: {
  clinicName: string;
  contactName: string;
  shortCode?: string | null;
  adminPortalUrl: string;
  staffPortalUrl: string;
  clinicPhone?: string | null;
  contactPhone?: string | null;
  siteOrigin?: string;
}): { bookingUrl: string; whatsappTryUrl: string | null; message: string; whatsappHref: string | null } {
  const origin = (params.siteOrigin ?? "https://conversationalaistudio.online").replace(/\/+$/, "");
  const code = params.shortCode?.trim().toUpperCase() || "";
  const slug = code ? buildClinicSlug(params.clinicName, code) : "";
  const bookingUrl = slug ? `${origin}/c/${encodeURIComponent(slug)}` : origin;
  const whatsappTryUrl = code
    ? `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${code}`)}`
    : null;

  const message = [
    `Hi ${params.contactName || "there"},`,
    "",
    `Great news! Your pilot AI assistant for *${params.clinicName}* has been approved and is now live.`,
    "",
    `Live 24/7 Patient Booking Page:`,
    bookingUrl,
    ...(whatsappTryUrl ? ["", `Test on WhatsApp (send TRY ${code}):`, whatsappTryUrl] : []),
    "",
    `Clinic Admin Portal (keep private — manage bookings, hours, doctors & fees):`,
    params.adminPortalUrl,
    "",
    `Front-Desk Staff Portal (appointments & conversations):`,
    params.staffPortalUrl,
  ].join("\n");

  const digits =
    normalizeWhatsAppDigits(params.contactPhone ?? undefined) ??
    normalizeWhatsAppDigits(params.clinicPhone ?? undefined);

  return {
    bookingUrl,
    whatsappTryUrl,
    message,
    whatsappHref: digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null,
  };
}

export const ROI_PILOT_CONTEXT_KEY = "mirai-roi-pilot-summary";

export type StoredRoiPilotContext = {
  summary: string;
  netMonthlyProfit: number;
  annualNetProfit: number;
  monthlyTechCost: number;
};

export function saveStoredRoiPilotContext(ctx: StoredRoiPilotContext): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ROI_PILOT_CONTEXT_KEY, JSON.stringify(ctx));
  } catch {
    // Ignore storage restrictions in private browsing
  }
}

export function readStoredRoiPilotContext(): StoredRoiPilotContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ROI_PILOT_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return null;
    const summary = str(parsed["summary"]);
    const netMonthlyProfit = Number(parsed["netMonthlyProfit"]);
    const annualNetProfit = Number(parsed["annualNetProfit"]);
    const monthlyTechCost = Number(parsed["monthlyTechCost"]);
    if (
      !summary ||
      !Number.isFinite(netMonthlyProfit) ||
      !Number.isFinite(annualNetProfit) ||
      !Number.isFinite(monthlyTechCost)
    ) {
      return null;
    }
    return { summary, netMonthlyProfit, annualNetProfit, monthlyTechCost };
  } catch {
    return null;
  }
}
