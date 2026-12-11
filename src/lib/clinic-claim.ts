import { buildClinicSlug } from "@/lib/ai-booking";
import { normalizeWhatsAppDigits } from "@/lib/clinic-discovery";

export type ClaimStatus = "unclaimed" | "pending" | "claimed";

export type ClinicClaimRequest = {
  id: string;
  claimant_name: string;
  role: string;
  email: string;
  phone: string;
  note: string;
  request_type: "claim" | "update_or_remove";
  submitted_at: string;
  phone_matches_listing: boolean;
  email_matches_website: boolean;
};

export type ClinicClaimMeta = {
  status: ClaimStatus;
  pending?: ClinicClaimRequest | null;
  claimed_by_email?: string | null;
  claimed_by_phone?: string | null;
  claimed_by_name?: string | null;
  claimed_at?: string | null;
  last_rejected_at?: string | null;
  last_rejection_reason?: string | null;
};

const GENERIC_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "rediffmail.com",
  "proton.me",
  "protonmail.com",
]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function parsePendingRequest(raw: unknown): ClinicClaimRequest | null {
  if (!isRecord(raw)) return null;
  const claimantName = str(raw["claimant_name"]);
  const email = str(raw["email"]).toLowerCase();
  const phone = str(raw["phone"]);
  if (!claimantName || (!phone && !email)) return null;
  const reqType = raw["request_type"] === "update_or_remove" ? "update_or_remove" : "claim";
  return {
    id: str(raw["id"]) || "claim",
    claimant_name: claimantName,
    role: str(raw["role"]) || "Owner / Manager",
    email,
    phone,
    note: str(raw["note"]),
    request_type: reqType,
    submitted_at: str(raw["submitted_at"]) || new Date().toISOString(),
    phone_matches_listing: Boolean(raw["phone_matches_listing"]),
    email_matches_website: Boolean(raw["email_matches_website"]),
  };
}

/** Reads clinic claim metadata from `clinics.call_settings`. */
export function readClinicClaim(callSettings: unknown): ClinicClaimMeta {
  if (!isRecord(callSettings) || !isRecord(callSettings["claim"])) {
    return { status: "unclaimed" };
  }
  const raw = callSettings["claim"];
  const rawStatus = raw["status"];
  const pending = parsePendingRequest(raw["pending"]);
  const status: ClaimStatus =
    rawStatus === "claimed"
      ? "claimed"
      : rawStatus === "pending" && pending
        ? "pending"
        : "unclaimed";

  return {
    status,
    pending: status === "pending" ? pending : null,
    claimed_by_email: str(raw["claimed_by_email"]) || null,
    claimed_by_phone: str(raw["claimed_by_phone"]) || null,
    claimed_by_name: str(raw["claimed_by_name"]) || null,
    claimed_at: str(raw["claimed_at"]) || null,
    last_rejected_at: str(raw["last_rejected_at"]) || null,
    last_rejection_reason: str(raw["last_rejection_reason"]) || null,
  };
}

/** Merges claim metadata into `clinics.call_settings` without disturbing other keys (CRM, Google Place ID, etc.). */
export function mergeClinicClaim(
  callSettings: unknown,
  claim: ClinicClaimMeta,
): Record<string, unknown> {
  const base = isRecord(callSettings) ? { ...callSettings } : {};
  return {
    ...base,
    claim,
  };
}

/** Checks whether the claimant's phone matches the clinic's public listing phone (comparing last 10 digits). */
export function phoneMatchesClinicListing(
  claimantPhone: string,
  clinicPhone?: string | null,
): boolean {
  const a = normalizeWhatsAppDigits(claimantPhone);
  const b = normalizeWhatsAppDigits(clinicPhone ?? undefined);
  if (!a || !b) return false;
  return a === b || (a.length >= 10 && b.length >= 10 && a.slice(-10) === b.slice(-10));
}

function normalizeHost(rawUrl: string): string | null {
  try {
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

/** Checks whether a claimant's non-generic email domain matches the clinic's listed website domain. */
export function emailMatchesClinicWebsite(
  email: string,
  websiteOrNotes?: string | null,
): boolean {
  const domain = email.trim().toLowerCase().split("@").at(1) ?? "";
  if (!domain || GENERIC_EMAIL_DOMAINS.has(domain)) return false;
  const source = (websiteOrNotes ?? "").trim();
  if (!source) return false;
  const urlMatch = source.match(/https?:\/\/[^\s)>"']+/i);
  const candidate = urlMatch ? urlMatch[0] : source;
  const host = normalizeHost(candidate);
  if (!host) return false;
  return domain === host || domain.endsWith(`.${host}`) || host.endsWith(`.${domain}`);
}

/** Builds a clean WhatsApp handover message and link for sending approved admin access to a clinic owner. */
export function buildClaimApprovalHandover(params: {
  clinicName: string;
  claimantName: string;
  shortCode?: string | null;
  adminPortalUrl: string;
  staffPortalUrl: string;
  clinicPhone?: string | null;
  claimantPhone?: string | null;
  siteOrigin?: string;
}): { bookingUrl: string; message: string; whatsappHref: string | null } {
  const origin = (params.siteOrigin ?? "https://conversationalaistudio.online").replace(/\/+$/, "");
  const slug = params.shortCode
    ? buildClinicSlug(params.clinicName, params.shortCode)
    : "";
  const bookingUrl = slug ? `${origin}/c/${encodeURIComponent(slug)}` : origin;

  const message = [
    `Hi ${params.claimantName},`,
    "",
    `Your claim for *${params.clinicName}* on Conversational Flows Studio has been approved!`,
    "",
    `Admin Portal (manage appointments, timings, doctors & fees):`,
    params.adminPortalUrl,
    "",
    `Front-Desk Staff Portal (appointments only):`,
    params.staffPortalUrl,
    "",
    `Your live 24/7 Patient Booking Page:`,
    bookingUrl,
    "",
    "Keep the Admin Portal link private. You can update clinic hours, doctors, consultation fees, and FAQs anytime — Mirai updates immediately across web, WhatsApp, and phone.",
  ].join("\n");

  const digits =
    normalizeWhatsAppDigits(params.claimantPhone ?? undefined) ??
    normalizeWhatsAppDigits(params.clinicPhone ?? undefined);

  return {
    bookingUrl,
    message,
    whatsappHref: digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null,
  };
}
