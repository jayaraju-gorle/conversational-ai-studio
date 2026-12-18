import { buildClinicSlug } from "@/lib/ai-booking";
import { mergeClinicCrm, readClinicCrm } from "@/lib/business-crm";
import {
  CLINIC_SAMPLE,
  clinicKnowledge,
  clinicPrompt,
  receptionistAudience,
  stepError,
  type ClinicInput,
} from "@/lib/clinic";
import { generateClinicShortCode } from "@/lib/clinic-discovery";
import {
  buildPilotApprovalHandover,
  mergeClinicPilot,
  readClinicPilot,
  type ClinicPilotMeta,
} from "@/lib/pilot-setup";
import { portalAdminSignature } from "@/lib/portal.functions";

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

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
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
      console.error(`pilot email failed [${res.status}]:`, (await res.text()).slice(0, 400));
      return false;
    }
    return true;
  } catch (err) {
    console.error("pilot email error", err);
    return false;
  }
}

async function resolveOwnerUserId(db: Db): Promise<string> {
  const envOwner = process.env["CLINIC_OWNER_USER_ID"]?.trim();
  if (envOwner) return envOwner;
  const { data } = await db
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle();
  if (data?.user_id) return data.user_id;
  throw new Error(
    "Pilot setup is temporarily unavailable (owner account could not be resolved).",
  );
}

export interface SubmitPilotSetupInput {
  contactName: string;
  contactRole: string;
  contactEmail: string;
  contactPhone: string;
  clinic: ClinicInput;
  submittedByUserId?: string | undefined;
  utmSummary?: string | undefined;
  siteOrigin?: string | undefined;
}

export async function submitPilotSetup(db: Db, input: SubmitPilotSetupInput) {
  const cleanClinic: ClinicInput = {
    name: input.clinic.name.trim(),
    phone: input.clinic.phone.trim(),
    emergency_phone: input.clinic.emergency_phone.trim(),
    email: input.clinic.email.trim() || input.contactEmail.trim(),
    address: input.clinic.address.trim(),
    map_url: input.clinic.map_url.trim(),
    hours: input.clinic.hours,
    doctors: input.clinic.doctors
      .filter((d) => d.name.trim())
      .map((d) => ({
        name: d.name.trim(),
        specialty: d.specialty.trim(),
        days: d.days.trim(),
        fee: d.fee.trim(),
      })),
    insurance: input.clinic.insurance.trim(),
    notes: input.clinic.notes.trim(),
  };

  for (const step of [0, 1, 2]) {
    const err = stepError(step, cleanClinic);
    if (err) throw new Error(err);
  }

  const ownerUserId = await resolveOwnerUserId(db);
  const nowIso = new Date().toISOString();

  const { data: existingCodesRows } = await db.from("clinics").select("test_code").limit(5000);
  const existingCodes = new Set<string>(
    (existingCodesRows ?? [])
      .map((r) => (typeof r.test_code === "string" ? r.test_code.trim().toUpperCase() : ""))
      .filter(Boolean),
  );
  const shortCode = generateClinicShortCode(cleanClinic.name, existingCodes);

  const firm = receptionistAudience(cleanClinic.name, cleanClinic.doctors) === "client";
  const { data: kbRow, error: kbErr } = await db
    .from("knowledge_bases")
    .insert({
      user_id: ownerUserId,
      name: `${cleanClinic.name} — ${firm ? "firm" : "clinic"} guide`,
      content: clinicKnowledge(cleanClinic),
      updated_at: nowIso,
    } as never)
    .select("id")
    .single();
  if (kbErr || !kbRow) {
    throw new Error("Could not initialize your clinic knowledge guide. Please try again.");
  }
  const kbId = (kbRow as { id: string }).id;

  const { data: scRow, error: scErr } = await db
    .from("custom_scenarios")
    .insert({
      user_id: ownerUserId,
      label: `${cleanClinic.name} assistant`,
      prompt: clinicPrompt(cleanClinic.name, cleanClinic.doctors),
      sample: CLINIC_SAMPLE,
      kb_ids: [kbId],
      updated_at: nowIso,
    } as never)
    .select("id")
    .single();
  if (scErr || !scRow) {
    throw new Error("Could not initialize your assistant profile. Please try again.");
  }
  const scenarioId = (scRow as { id: string }).id;

  const contactName = input.contactName.trim();
  const contactRole = input.contactRole.trim() || "Owner / Doctor";
  const contactEmail = input.contactEmail.trim().toLowerCase();
  const contactPhone = input.contactPhone.trim() || cleanClinic.phone;

  const pilotMeta: ClinicPilotMeta = {
    status: "pending_approval",
    submitted_by_name: contactName,
    submitted_by_role: contactRole,
    submitted_by_email: contactEmail,
    submitted_by_phone: contactPhone,
    submitted_by_user_id: input.submittedByUserId ?? null,
    submitted_at: nowIso,
    reviewed_at: null,
    reviewed_by: null,
    rejection_reason: null,
    utm_summary: input.utmSummary?.trim() || null,
  };

  const callSettings: Record<string, unknown> = {
    source: "self_serve_pilot",
    last_updated_by: `Pilot Setup (${contactName})`,
    last_updated_at: nowIso,
    pilot: pilotMeta,
    claim: {
      status: "claimed",
      pending: null,
      claimed_by_name: contactName,
      claimed_by_email: contactEmail,
      claimed_by_phone: contactPhone,
      claimed_at: nowIso,
    },
    crm: {
      stage: "new",
      contact_name: contactName,
      notes: [
        {
          id: crypto.randomUUID(),
          text: `Self-serve pilot setup submitted by ${contactName} (${contactRole})${input.utmSummary ? ` · ${input.utmSummary}` : ""}.`,
          created_at: nowIso,
          source: "typed",
        },
      ],
      last_contacted_at: null,
      next_follow_up: null,
    },
  };

  const { data: clinicRow, error: clinicErr } = await db
    .from("clinics")
    .insert({
      ...cleanClinic,
      owner_id: ownerUserId,
      test_code: shortCode,
      kb_id: kbId,
      scenario_id: scenarioId,
      hours: cleanClinic.hours as never,
      doctors: cleanClinic.doctors as never,
      call_settings: callSettings as never,
      updated_at: nowIso,
    } as never)
    .select("id,portal_token,test_code")
    .single();

  if (clinicErr || !clinicRow) {
    throw new Error("Could not create your pilot clinic portal. Please try again.");
  }

  const created = clinicRow as { id: string; portal_token: string; test_code: string };
  if (!created.portal_token) {
    throw new Error("Portal access token could not be generated.");
  }

  const origin = (input.siteOrigin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
  const adminKey = await portalAdminSignature(created.portal_token);
  const staffPortalUrl = `${origin}/portal/${created.portal_token}`;
  const adminPortalUrl = `${staffPortalUrl}?admin=${adminKey}`;
  const slug = buildClinicSlug(cleanClinic.name, created.test_code);
  const bookingUrl = `${origin}/c/${encodeURIComponent(slug)}`;

  // Notify super admin immediately for approval review.
  await sendResendEmail({
    to: ADMIN_ALERT_TO,
    subject: `Pilot approval needed: ${cleanClinic.name}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">New Pilot Assistant Request — Approval Needed</h2>
      <p style="font-size:14px">A clinic submitted the self-serve pilot setup form. Their portal is ready for preview, and their live AI assistant is held until you approve it.</p>
      <table style="border-collapse:collapse;font-size:14px">
        <tr><td style="padding:4px 12px 4px 0;color:#666">Clinic</td><td><strong>${esc(cleanClinic.name)}</strong> (${esc(created.test_code)})</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Submitted by</td><td>${esc(contactName)} (${esc(contactRole)})</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Email</td><td>${esc(contactEmail)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Contact phone</td><td>${esc(contactPhone)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Clinic phone</td><td>${esc(cleanClinic.phone)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Address</td><td>${esc(cleanClinic.address || "—")}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Doctors</td><td>${esc(cleanClinic.doctors.map((d) => `${d.name} (${d.fee})`).join(", "))}</td></tr>
        ${input.utmSummary ? `<tr><td style="padding:4px 12px 4px 0;color:#666">Attribution</td><td>${esc(input.utmSummary)}</td></tr>` : ""}
      </table>
      <p style="margin-top:16px"><a href="${esc(`${origin}/businesses`)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Review, Approve or Reject in Businesses CRM</a></p>
    </div>`,
  });

  // Best-effort confirmation email to the clinic owner with their portal links so they never lose access.
  const ownerEmailSent = await sendResendEmail({
    to: contactEmail,
    subject: `Your clinic portal is ready — ${cleanClinic.name}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">Your portal for ${esc(cleanClinic.name)} is ready!</h2>
      <p style="font-size:14px">Hi ${esc(contactName)},</p>
      <p style="font-size:14px">Thank you for setting up your pilot with Conversational Flows Studio. Your Clinic Admin Portal is up and running right now so you can review or update your doctors, opening hours, consultation fees, and FAQs anytime.</p>
      <p style="margin:16px 0"><a href="${esc(adminPortalUrl)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Open Your Clinic Admin Portal</a></p>
      <ul style="font-size:13px;line-height:1.6;color:#333">
        <li><strong>Clinic Admin Portal (keep private):</strong> <a href="${esc(adminPortalUrl)}">${esc(adminPortalUrl)}</a></li>
        <li><strong>Front-Desk Staff Portal (appointments &amp; conversations):</strong> <a href="${esc(staffPortalUrl)}">${esc(staffPortalUrl)}</a></li>
      </ul>
      <p style="font-size:13px;color:#555;background:#f8f8f8;padding:12px;border-radius:8px"><strong>What happens next?</strong> Our team will review your clinic details and activate your live 24/7 AI assistant (WhatsApp, Website chat &amp; voice, Phone &amp; AI assistants). We'll email you right away once it's approved and live.</p>
    </div>`,
  });

  return {
    ok: true as const,
    clinicId: created.id,
    clinicName: cleanClinic.name,
    shortCode: created.test_code,
    portalToken: created.portal_token,
    adminKey,
    adminPortalUrl,
    staffPortalUrl,
    bookingUrl,
    pilotStatus: "pending_approval" as const,
    ownerEmailSent,
  };
}

export async function approvePilotSetup(
  db: Db,
  params: {
    clinicId: string;
    reviewerLabel: string;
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

  const currentPilot = readClinicPilot(clinic.call_settings);
  if (!currentPilot) throw new Error("This clinic does not have a pilot request.");
  if (!clinic.portal_token) throw new Error("Portal token is missing for this clinic.");

  const nowIso = new Date().toISOString();
  const origin = (params.siteOrigin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
  const adminKey = await portalAdminSignature(clinic.portal_token);
  const staffPortalUrl = `${origin}/portal/${clinic.portal_token}`;
  const adminPortalUrl = `${staffPortalUrl}?admin=${adminKey}`;
  const slug = clinic.test_code ? buildClinicSlug(clinic.name, clinic.test_code) : clinic.id;
  const bookingUrl = `${origin}/c/${encodeURIComponent(slug)}`;

  const nextPilot: ClinicPilotMeta = {
    ...currentPilot,
    status: "approved",
    reviewed_at: nowIso,
    reviewed_by: params.reviewerLabel,
    rejection_reason: null,
  };

  let nextSettings = mergeClinicPilot(clinic.call_settings, nextPilot);
  const existingCrm = readClinicCrm(nextSettings);
  nextSettings = mergeClinicCrm(nextSettings, {
    ...existingCrm,
    stage: "pilot_live",
    contact_name: existingCrm.contact_name || currentPilot.submitted_by_name,
    last_contacted_at: nowIso,
    notes: [
      {
        id: crypto.randomUUID(),
        text: `Pilot approved by ${params.reviewerLabel}. Live AI assistant activated.`,
        created_at: nowIso,
        source: "typed",
      },
      ...existingCrm.notes,
    ],
  });

  const { error: saveErr } = await db
    .from("clinics")
    .update({
      call_settings: nextSettings as never,
      updated_at: nowIso,
    })
    .eq("id", clinic.id);
  if (saveErr) throw new Error("Could not save pilot approval.");

  // Best-effort studio account assignment if they signed up with the same email.
  let adminAccountAssigned = false;
  if (currentPilot.submitted_by_email && params.assignAdminRpc) {
    adminAccountAssigned = await params
      .assignAdminRpc(currentPilot.submitted_by_email)
      .catch(() => false);
  }

  // Ping IndexNow on production once approved.
  try {
    const { buildClinicIndexNowUrls, submitUrlsToIndexNow } = await import(
      "@/lib/server/indexnow.server"
    );
    void submitUrlsToIndexNow(
      buildClinicIndexNowUrls({
        id: clinic.id,
        name: clinic.name,
        shortCode: clinic.test_code,
      }),
      { requestOrigin: origin },
    );
  } catch {
    // Non-fatal
  }

  const handover = buildPilotApprovalHandover({
    clinicName: clinic.name,
    contactName: currentPilot.submitted_by_name,
    shortCode: clinic.test_code,
    adminPortalUrl,
    staffPortalUrl,
    clinicPhone: clinic.phone,
    contactPhone: currentPilot.submitted_by_phone,
    siteOrigin: origin,
  });

  const emailSent = currentPilot.submitted_by_email
    ? await sendResendEmail({
        to: currentPilot.submitted_by_email,
        subject: `Your AI assistant is live! — ${clinic.name}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">${esc(clinic.name)} is approved &amp; live!</h2>
      <p style="font-size:14px">Hi ${esc(currentPilot.submitted_by_name || "there")},</p>
      <p style="font-size:14px">Your pilot for <strong>${esc(clinic.name)}</strong> has been approved! Your 24/7 AI appointment assistant is now active across your booking page, WhatsApp, phone, and AI assistants.</p>
      <p style="margin:16px 0"><a href="${esc(bookingUrl)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Open Your Live Booking Page</a></p>
      <ul style="font-size:13px;line-height:1.6;color:#333">
        <li><strong>Live 24/7 Patient Booking Page:</strong> <a href="${esc(bookingUrl)}">${esc(bookingUrl)}</a></li>
        ${handover.whatsappTryUrl ? `<li><strong>Test on WhatsApp (TRY ${esc(clinic.test_code ?? "")}):</strong> <a href="${esc(handover.whatsappTryUrl)}">${esc(handover.whatsappTryUrl)}</a></li>` : ""}
        <li><strong>Clinic Admin Portal (keep private):</strong> <a href="${esc(adminPortalUrl)}">${esc(adminPortalUrl)}</a></li>
        <li><strong>Front-Desk Staff Portal (appointments only):</strong> <a href="${esc(staffPortalUrl)}">${esc(staffPortalUrl)}</a></li>
      </ul>
    </div>`,
      })
    : false;

  return {
    ok: true as const,
    clinicId: clinic.id,
    clinicName: clinic.name,
    contactName: currentPilot.submitted_by_name,
    contactEmail: currentPilot.submitted_by_email,
    adminPortalUrl,
    staffPortalUrl,
    bookingUrl,
    whatsappHandoverUrl: handover.whatsappHref,
    emailSent,
    adminAccountAssigned,
  };
}

export async function rejectPilotSetup(
  db: Db,
  params: {
    clinicId: string;
    reviewerLabel: string;
    reason?: string | undefined;
    siteOrigin?: string | undefined;
  },
) {
  const { data: clinic, error: loadErr } = await db
    .from("clinics")
    .select("id,name,call_settings")
    .eq("id", params.clinicId)
    .maybeSingle();
  if (loadErr || !clinic) throw new Error("Clinic not found.");

  const currentPilot = readClinicPilot(clinic.call_settings);
  if (!currentPilot) throw new Error("This clinic does not have a pilot request.");

  const nowIso = new Date().toISOString();
  const reason = params.reason?.trim() || null;
  const nextPilot: ClinicPilotMeta = {
    ...currentPilot,
    status: "rejected",
    reviewed_at: nowIso,
    reviewed_by: params.reviewerLabel,
    rejection_reason: reason,
  };

  let nextSettings = mergeClinicPilot(clinic.call_settings, nextPilot);
  const existingCrm = readClinicCrm(nextSettings);
  nextSettings = mergeClinicCrm(nextSettings, {
    ...existingCrm,
    stage: "paused",
    notes: [
      {
        id: crypto.randomUUID(),
        text: `Pilot rejected by ${params.reviewerLabel}${reason ? `: ${reason}` : "."}`,
        created_at: nowIso,
        source: "typed",
      },
      ...existingCrm.notes,
    ],
  });

  const { error: saveErr } = await db
    .from("clinics")
    .update({
      call_settings: nextSettings as never,
      updated_at: nowIso,
    })
    .eq("id", clinic.id);
  if (saveErr) throw new Error("Could not reject the pilot request.");

  const origin = (params.siteOrigin ?? DEFAULT_ORIGIN).replace(/\/+$/, "");
  if (currentPilot.submitted_by_email) {
    await sendResendEmail({
      to: currentPilot.submitted_by_email,
      subject: `Update on your pilot request — ${clinic.name}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px">
        <h2 style="margin:0 0 12px">Update on your pilot request for ${esc(clinic.name)}</h2>
        <p style="font-size:14px">Hi ${esc(currentPilot.submitted_by_name || "there")},</p>
        <p style="font-size:14px">We were unable to approve your pilot assistant request for <strong>${esc(clinic.name)}</strong> at this time.${reason ? ` Note from our team: ${esc(reason)}` : ""}</p>
        <p style="font-size:14px">If you'd like to discuss or verify your clinic details, please reach out via our <a href="${esc(`${origin}/#contact-us`)}">Contact us</a> form.</p>
      </div>`,
    });
  }

  return { ok: true as const };
}
