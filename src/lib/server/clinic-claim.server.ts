import { buildClinicSlug } from "@/lib/ai-booking";
import { mergeClinicCrm, readClinicCrm } from "@/lib/business-crm";
import {
  buildClaimApprovalHandover,
  emailMatchesClinicWebsite,
  mergeClinicClaim,
  phoneMatchesClinicListing,
  readClinicClaim,
  type ClinicClaimMeta,
  type ClinicClaimRequest,
} from "@/lib/clinic-claim";
import { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import { portalAdminSignature } from "@/lib/portal.functions";
import { resolveClinicByIdOrCode } from "@/lib/server/clinic-mode.server";

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

const ADMIN_ALERT_TO = "gorlej2015@email.iimcal.ac.in";
const DEFAULT_ORIGIN = "https://conversationalaistudio.online";

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendResendEmail(params: { to: string; subject: string; html: string }): Promise<boolean> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!apiKey || !resendKey) return false;
  try {
    const res = await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify({
        from: "Conversational Flows Studio <onboarding@resend.dev>",
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!res.ok) {
      console.error(`claim email failed [${res.status}]:`, (await res.text()).slice(0, 400));
      return false;
    }
    return true;
  } catch (err) {
    console.error("claim email error", err);
    return false;
  }
}

export interface SubmitClinicClaimInput {
  clinicIdOrSlug: string;
  claimantName: string;
  role: string;
  email?: string | undefined;
  phone: string;
  note?: string | undefined;
  requestType?: "claim" | "update_or_remove" | undefined;
  siteOrigin?: string | undefined;
}

export async function submitClinicClaim(db: Db, input: SubmitClinicClaimInput) {
  const clinic = await resolveClinicByIdOrCode(db, input.clinicIdOrSlug);
  if (!clinic) {
    throw new Error("Clinic page was not found.");
  }
  if (clinic.id === PUBLIC_SAMPLE_BUSINESS_ID) {
    throw new Error("This fictional sample clinic cannot be claimed.");
  }

  const existing = readClinicClaim(clinic.call_settings);
  const requestType = input.requestType === "update_or_remove" ? "update_or_remove" : "claim";
  if (existing.status === "claimed" && requestType === "claim") {
    throw new Error(
      "This business has already been claimed. Please contact support if you need additional team access.",
    );
  }

  const cs =
    clinic.call_settings && typeof clinic.call_settings === "object" && !Array.isArray(clinic.call_settings)
      ? (clinic.call_settings as Record<string, unknown>)
      : {};
  const websiteSource =
    (typeof cs["website_uri"] === "string" && cs["website_uri"]) || clinic.notes || "";
  const normalizedEmail = (input.email ?? "").trim().toLowerCase();

  const pendingRequest: ClinicClaimRequest = {
    id: crypto.randomUUID(),
    claimant_name: input.claimantName.trim(),
    role: input.role.trim() || "Owner / Manager",
    email: normalizedEmail,
    phone: input.phone.trim(),
    note: (input.note ?? "").trim(),
    request_type: requestType,
    submitted_at: new Date().toISOString(),
    phone_matches_listing: phoneMatchesClinicListing(input.phone, clinic.phone),
    email_matches_website: normalizedEmail
      ? emailMatchesClinicWebsite(normalizedEmail, websiteSource)
      : false,
  };

  const nextClaim: ClinicClaimMeta = {
    ...existing,
    status: existing.status === "claimed" ? "claimed" : "pending",
    pending: pendingRequest,
  };

  const mergedSettings = mergeClinicClaim(clinic.call_settings, nextClaim);
  const { error } = await db
    .from("clinics")
    .update({
      call_settings: mergedSettings as never,
      updated_at: new Date().toISOString(),
    })
    .eq("id", clinic.id);
  if (error) throw new Error("Couldn't submit your request. Please try again.");

  const origin = (input.siteOrigin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
  const verifyBadges = [
    pendingRequest.phone_matches_listing ? "Phone matches public listing ✓" : "Phone differs from listing",
    pendingRequest.email_matches_website ? "Email domain matches clinic website ✓" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  await sendResendEmail({
    to: ADMIN_ALERT_TO,
    subject: `${requestType === "update_or_remove" ? "Listing update/removal request" : "Business claim request"}: ${clinic.name}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">${requestType === "update_or_remove" ? "Clinic Listing Update / Removal Request" : "New Clinic Claim Request"}</h2>
      <p style="font-size:14px"><strong>Clinic:</strong> ${esc(clinic.name)} (${esc(clinic.test_code ?? "")})</p>
      <table style="border-collapse:collapse;font-size:14px">
        <tr><td style="padding:4px 12px 4px 0;color:#666">Claimant</td><td>${esc(pendingRequest.claimant_name)} (${esc(pendingRequest.role)})</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Phone</td><td>${esc(pendingRequest.phone)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Email</td><td>${esc(pendingRequest.email || "Not provided")}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Listed Phone</td><td>${esc(clinic.phone ?? "—")}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Signals</td><td>${esc(verifyBadges)}</td></tr>
      </table>
      ${pendingRequest.note ? `<p style="font-size:14px"><strong>Note:</strong><br>${esc(pendingRequest.note)}</p>` : ""}
      <p style="margin-top:16px"><a href="${esc(`${origin}/businesses`)}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Review &amp; Approve in Businesses CRM</a></p>
    </div>`,
  });

  return {
    ok: true as const,
    status: nextClaim.status,
    clinicName: clinic.name,
  };
}

export async function approveClinicClaim(
  db: Db,
  params: {
    clinicId: string;
    siteOrigin?: string | undefined;
    assignAdminRpc?: ((email: string) => Promise<boolean>) | undefined;
  },
) {
  const { data: clinic, error: loadErr } = await db
    .from("clinics")
    .select("id,name,phone,test_code,portal_token,call_settings")
    .eq("id", params.clinicId)
    .maybeSingle();
  if (loadErr || !clinic) throw new Error("Clinic not found.");

  const currentClaim = readClinicClaim(clinic.call_settings);
  const pending = currentClaim.pending;
  if (!pending) throw new Error("No pending claim request found for this clinic.");
  if (!clinic.portal_token) throw new Error("Portal token is missing for this clinic.");

  const origin = (params.siteOrigin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
  const adminKey = await portalAdminSignature(clinic.portal_token);
  const staffPortalUrl = `${origin}/portal/${clinic.portal_token}`;
  const adminPortalUrl = `${staffPortalUrl}?admin=${adminKey}`;
  const slug = clinic.test_code ? buildClinicSlug(clinic.name, clinic.test_code) : clinic.id;
  const bookingUrl = `${origin}/c/${encodeURIComponent(slug)}`;

  const nextClaim: ClinicClaimMeta = {
    status: "claimed",
    pending: null,
    claimed_by_email: pending.email || null,
    claimed_by_phone: pending.phone || null,
    claimed_by_name: pending.claimant_name,
    claimed_at: new Date().toISOString(),
    last_rejected_at: currentClaim.last_rejected_at ?? null,
    last_rejection_reason: null,
  };

  let nextSettings = mergeClinicClaim(clinic.call_settings, nextClaim);
  const existingCrm = readClinicCrm(nextSettings);
  if (["new", "contacted", "demo_sent"].includes(existingCrm.stage)) {
    nextSettings = mergeClinicCrm(nextSettings, {
      ...existingCrm,
      stage: "pilot_live",
      contact_name: existingCrm.contact_name || pending.claimant_name,
      last_contacted_at: new Date().toISOString(),
    });
  }

  const { error: saveErr } = await db
    .from("clinics")
    .update({
      call_settings: nextSettings as never,
      updated_at: new Date().toISOString(),
    })
    .eq("id", clinic.id);
  if (saveErr) throw new Error("Couldn't save claim approval.");

  // Best-effort account assignment if the claimant provided an email matching an existing studio account.
  let adminAccountAssigned = false;
  if (pending.email && params.assignAdminRpc) {
    adminAccountAssigned = await params.assignAdminRpc(pending.email).catch(() => false);
  }

  const handover = buildClaimApprovalHandover({
    clinicName: clinic.name,
    claimantName: pending.claimant_name,
    shortCode: clinic.test_code,
    adminPortalUrl,
    staffPortalUrl,
    clinicPhone: clinic.phone,
    claimantPhone: pending.phone,
    siteOrigin: origin,
  });

  const emailSent = pending.email
    ? await sendResendEmail({
        to: pending.email,
        subject: `Your clinic portal is ready — ${clinic.name}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">Welcome! ${esc(clinic.name)} is now verified</h2>
      <p style="font-size:14px">Hi ${esc(pending.claimant_name)},</p>
      <p style="font-size:14px">Your claim for <strong>${esc(clinic.name)}</strong> has been approved. You can now manage incoming appointment requests and update your doctors, timings, consultation fees, and FAQs anytime:</p>
      <p style="margin:16px 0"><a href="${esc(adminPortalUrl)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Open Clinic Admin Portal</a></p>
      <ul style="font-size:13px;line-height:1.6;color:#333">
        <li><strong>Clinic Admin Portal (keep private):</strong> <a href="${esc(adminPortalUrl)}">${esc(adminPortalUrl)}</a></li>
        <li><strong>Front-Desk Staff Portal (appointments only):</strong> <a href="${esc(staffPortalUrl)}">${esc(staffPortalUrl)}</a></li>
        <li><strong>Live 24/7 Patient Booking Page:</strong> <a href="${esc(bookingUrl)}">${esc(bookingUrl)}</a></li>
      </ul>
      <p style="font-size:12px;color:#777">You can also sign up at <a href="${esc(`${origin}/auth`)}">${esc(`${origin}/auth`)}</a> with ${esc(pending.email)} to manage your business inside Conversational Flows Studio.</p>
    </div>`,
      })
    : false;

  return {
    ok: true as const,
    clinicId: clinic.id,
    clinicName: clinic.name,
    claimantEmail: pending.email,
    claimantName: pending.claimant_name,
    adminPortalUrl,
    staffPortalUrl,
    bookingUrl,
    whatsappHandoverUrl: handover.whatsappHref,
    emailSent,
    adminAccountAssigned,
  };
}

export async function rejectClinicClaim(
  db: Db,
  params: { clinicId: string; reason?: string | undefined },
) {
  const { data: clinic, error: loadErr } = await db
    .from("clinics")
    .select("id,call_settings")
    .eq("id", params.clinicId)
    .maybeSingle();
  if (loadErr || !clinic) throw new Error("Clinic not found.");

  const currentClaim = readClinicClaim(clinic.call_settings);
  const nextClaim: ClinicClaimMeta = {
    ...currentClaim,
    status: currentClaim.status === "claimed" ? "claimed" : "unclaimed",
    pending: null,
    last_rejected_at: new Date().toISOString(),
    last_rejection_reason: params.reason?.trim() || null,
  };

  const merged = mergeClinicClaim(clinic.call_settings, nextClaim);
  const { error: saveErr } = await db
    .from("clinics")
    .update({
      call_settings: merged as never,
      updated_at: new Date().toISOString(),
    })
    .eq("id", clinic.id);
  if (saveErr) throw new Error("Couldn't reject the claim request.");

  return { ok: true as const };
}
