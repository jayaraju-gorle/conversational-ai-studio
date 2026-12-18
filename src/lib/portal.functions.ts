// Token-based clinic portal with role separation:
// - Support staff link (/portal/<token>): appointments only.
// - Clinic admin link (/portal/<token>?admin=<hmac>): clinic info/FAQs + appointments.
// - Aura demo portal (/aura-portal): public fictional sample for demonstrating both roles.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DAYS, stepError, testCodeError, toClinicInput, type ClinicInput } from "@/lib/clinic";
import { CLINIC_COLUMNS, mergeUpdateMeta, type ClinicRow } from "@/lib/clinic-store";
import { PUBLIC_CLINIC_NAME, PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";

const AURA_FALLBACK_DETAILS: ClinicInput = {
  name: PUBLIC_CLINIC_NAME,
  phone: "+91 7965861525",
  emergency_phone: "",
  email: "",
  address:
    "Suite 204, Willow Health Centre, Green Park neighbourhood, Hyderabad (fictional address)",
  map_url: "https://www.google.com/maps/search/?api=1&query=Hyderabad%2C%20Telangana%2C%20India",
  hours: DAYS.map((day) => ({
    day,
    open: day !== "Sunday",
    slots: [
      { from: "10:00", to: "13:00" },
      { from: "17:00", to: "20:00" },
    ],
  })),
  doctors: [
    {
      name: "Dr. Anika Rao",
      specialty: "Family medicine",
      days: "Mon–Sat 10:00–13:00, 17:00–20:00",
      fee: "₹600",
    },
    {
      name: "Dr. Rohan Mehta",
      specialty: "Child health",
      days: "Mon–Sat 17:00–20:00",
      fee: "₹700",
    },
  ],
  insurance: "",
  notes:
    "Fictional sample clinic for live demonstrations. Services: family consultations, child health, preventive check-ups and vaccination inquiries.",
};

// In local dev without SUPABASE_SERVICE_ROLE_KEY, keep edits made in /admin-portal
// on globalThis so they survive Vite SSR module reloads and immediately show on /web-agent.
type LocalAuraPreview = ClinicInput & { shortCode: string };
const localPreviewStore = globalThis as typeof globalThis & {
  __localAuraPreview?: LocalAuraPreview;
};

function getLocalAuraPreview(): LocalAuraPreview {
  if (!localPreviewStore.__localAuraPreview) {
    localPreviewStore.__localAuraPreview = { ...AURA_FALLBACK_DETAILS, shortCode: "AURA" };
  }
  return localPreviewStore.__localAuraPreview;
}

function setLocalAuraPreview(next: LocalAuraPreview): LocalAuraPreview {
  localPreviewStore.__localAuraPreview = next;
  return next;
}

const token = z.string().regex(/^[a-f0-9]{64}$/);
const adminKeySchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .optional();

function signingSecret() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["LOVABLE_API_KEY"];
  if (!secret) throw new Error("Portal signing is unavailable.");
  return secret;
}

export async function portalAdminSignature(portalToken: string) {
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", signingSecret()).update(`portal-admin:${portalToken}`).digest("hex");
}

async function isValidAdminKey(portalToken: string, supplied?: string) {
  if (!supplied) return false;
  const { timingSafeEqual } = await import("node:crypto");
  const expected = Buffer.from(await portalAdminSignature(portalToken), "utf8");
  const actual = Buffer.from(supplied, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

async function clinicFor(t: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("clinics")
    .select(CLINIC_COLUMNS)
    .eq("portal_token", t)
    .maybeSingle();
  if (!data) throw new Error("This portal link is invalid or has been replaced.");
  return { db: supabaseAdmin, clinic: data as unknown as ClinicRow };
}

const ClinicUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(1).max(40),
  emergency_phone: z.string().max(40),
  email: z.string().max(160),
  address: z.string().max(400),
  map_url: z.string().max(400),
  hours: z
    .array(
      z.object({
        day: z.string(),
        open: z.boolean(),
        slots: z.array(z.object({ from: z.string(), to: z.string() })).min(1),
      }),
    )
    .length(7),
  doctors: z
    .array(
      z.object({
        name: z.string().max(120),
        specialty: z.string().max(200),
        days: z.string().max(160),
        fee: z.string().max(40),
      }),
    )
    .min(1),
  insurance: z.string().max(1000),
  notes: z.string().max(4000),
});

function validateClinicPayload(input: ClinicInput, isPublicSample: boolean): ClinicInput {
  const clean: ClinicInput = {
    ...input,
    name: isPublicSample ? "Aura Health Clinic" : input.name.trim(),
    doctors: input.doctors.filter((d) => d.name.trim()),
  };
  for (const step of [0, 1, 2]) {
    const err = stepError(step, clean);
    if (err) throw new Error(err);
  }
  return clean;
}

export const getPortal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token, adminKey: adminKeySchema }).parse(d))
  .handler(async ({ data }) => {
    const { db, clinic } = await clinicFor(data.token);
    const isAdmin = await isValidAdminKey(data.token, data.adminKey);
    const { loadClinicConversations } = await import("@/lib/server/portal-conversations.server");
    const [{ data: requests, error }, conversations] = await Promise.all([
      db
        .from("clinic_appointment_requests")
        .select("id,channel,patient_name,phone,doctor,preferred_time,reason,status,created_at")
        .eq("clinic_id", clinic.id)
        .order("created_at", { ascending: false })
        .limit(200),
      loadClinicConversations(db, { id: clinic.id, testCode: clinic.test_code, strictScope: true }).catch(() => []),
    ]);
    if (error) throw new Error("Couldn't load requests.");
    const { readClinicPilot } = await import("@/lib/pilot-setup");
    const pilot = readClinicPilot(clinic.call_settings);
    return {
      role: (isAdmin ? "admin" : "staff") as "admin" | "staff",
      clinic: { name: clinic.name },
      shortCode: isAdmin ? clinic.test_code : null,
      details: isAdmin ? toClinicInput(clinic) : null,
      pilotStatus: pilot?.status ?? null,
      pilotRejectionReason: pilot?.rejection_reason ?? null,
      requests: requests ?? [],
      conversations,
    };
  });

export const setPortalStatus = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ token, id: z.string().uuid(), status: z.enum(["new", "confirmed", "cancelled"]) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, clinic } = await clinicFor(data.token);
    const { error } = await db
      .from("clinic_appointment_requests")
      .update({ status: data.status })
      .eq("id", data.id)
      .eq("clinic_id", clinic.id);
    if (error) throw new Error("Couldn't update the request.");
    return { ok: true };
  });

export const savePortalClinic = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token,
        adminKey: z.string().regex(/^[a-f0-9]{64}$/),
        clinic: ClinicUpdateSchema,
        shortCode: z.string().max(20).optional(),
        origin: z.string().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await isValidAdminKey(data.token, data.adminKey)))
      throw new Error("Admin access is required to edit clinic details.");
    const { db, clinic } = await clinicFor(data.token);
    const clean = validateClinicPayload(data.clinic, false);
    const nextCode = data.shortCode?.trim().toUpperCase();
    if (nextCode !== undefined) {
      const codeErr = testCodeError(nextCode);
      if (codeErr) throw new Error(codeErr);
    }
    const { error } = await db
      .from("clinics")
      .update({
        ...clean,
        ...(nextCode ? { test_code: nextCode } : {}),
        call_settings: mergeUpdateMeta(clinic.call_settings, "Clinic Admin") as never,
        hours: clean.hours as never,
        doctors: clean.doctors as never,
        updated_at: new Date().toISOString(),
      })
      .eq("id", clinic.id);
    if (error)
      throw new Error(
        error.code === "23505"
          ? `Assistant code ${nextCode} is already in use.`
          : "Couldn't save clinic details.",
      );
    const finalCode = nextCode ?? clinic.test_code;
    const { isPilotActive } = await import("@/lib/pilot-setup");
    if (clinic.id !== PUBLIC_SAMPLE_BUSINESS_ID && isPilotActive(clinic.call_settings)) {
      const { buildClinicIndexNowUrls, submitUrlsToIndexNow } = await import(
        "@/lib/server/indexnow.server"
      );
      void submitUrlsToIndexNow(
        buildClinicIndexNowUrls({ id: clinic.id, name: clean.name, shortCode: finalCode }),
        { requestOrigin: data.origin ?? null },
      );
    }
    return { ok: true, clinic: clean, shortCode: finalCode };
  });

export const pingClinicIndexNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clinicId: z.string().uuid(),
        name: z.string().trim().min(1).max(200),
        shortCode: z.string().max(40).optional(),
        origin: z.string().max(200).optional(),
        force: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (data.clinicId === PUBLIC_SAMPLE_BUSINESS_ID) {
      return { ok: true, skipped: true, urls: [] as string[] };
    }
    let resolvedName = data.name;
    let resolvedCode: string | null = data.shortCode ?? null;
    if (!resolvedCode && process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row } = await supabaseAdmin
        .from("clinics")
        .select("name,test_code")
        .eq("id", data.clinicId)
        .maybeSingle();
      if (row) {
        resolvedName = row.name || resolvedName;
        resolvedCode = row.test_code ?? null;
      }
    }
    const { buildClinicIndexNowUrls, submitUrlsToIndexNow } = await import(
      "@/lib/server/indexnow.server"
    );
    const urls = buildClinicIndexNowUrls({
      id: data.clinicId,
      name: resolvedName,
      shortCode: resolvedCode,
    });
    return submitUrlsToIndexNow(urls, {
      requestOrigin: data.origin ?? null,
      ...(data.force ? { force: true } : {}),
    });
  });

export const getClinicAdminKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ clinicId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: clinic, error } = await context.supabase
      .from("clinics")
      .select("portal_token")
      .eq("id", data.clinicId)
      .maybeSingle();
    if (error || !clinic?.portal_token) throw new Error("Couldn't generate admin portal link.");
    return { adminKey: await portalAdminSignature(clinic.portal_token) };
  });

export const getClinicConversations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ clinicId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: clinic, error } = await context.supabase
      .from("clinics")
      .select("id,test_code")
      .eq("id", data.clinicId)
      .maybeSingle();
    if (error || !clinic) throw new Error("Couldn't load business conversations.");
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return [];
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { loadClinicConversations } = await import("@/lib/server/portal-conversations.server");
    const { data: siteAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    return loadClinicConversations(db, { id: clinic.id, testCode: clinic.test_code ?? "", strictScope: siteAdmin !== true });
  });

function auraRoleForCode(code?: string): "admin" | "staff" | null {
  const normalized = code?.trim().toUpperCase();
  if (normalized === "AURA-ADMIN") return "admin";
  if (normalized === "AURA-STAFF") return "staff";
  return null;
}

export const getAuraPublicInfo = createServerFn({ method: "POST" }).handler(async () => {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return getLocalAuraPreview();
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: clinic } = await db
    .from("clinics")
    .select(CLINIC_COLUMNS)
    .eq("id", PUBLIC_SAMPLE_BUSINESS_ID)
    .maybeSingle();
  return clinic
    ? { ...toClinicInput(clinic as unknown as ClinicRow), shortCode: clinic.test_code ?? "AURA" }
    : { ...AURA_FALLBACK_DETAILS, shortCode: "AURA" };
});

export type PublicClinicInfo = ClinicInput & {
  id: string;
  shortCode: string;
  claimStatus?: "unclaimed" | "pending" | "claimed";
  pilotStatus?: "pending_approval" | "approved" | "rejected";
  indexable?: boolean;
};

const ALLOWED_MAP_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "maps.google.com",
  "www.google.com",
  "google.com",
]);

export const resolveMapLink = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ url: z.string().trim().url().max(600) }).parse(d))
  .handler(async ({ data }) => {
    const { extractCoordsFromMapUrl } = await import("@/lib/clinic-form-helpers");
    const direct = extractCoordsFromMapUrl(data.url);
    if (direct) return direct;
    let parsed: URL;
    try {
      parsed = new URL(data.url);
    } catch {
      return null;
    }
    if (!ALLOWED_MAP_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    try {
      const res = await fetch(parsed.href, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      const fromUrl = extractCoordsFromMapUrl(res.url);
      if (fromUrl) return fromUrl;
      const html = (await res.text()).slice(0, 60_000);
      return extractCoordsFromMapUrl(html);
    } catch {
      return null;
    }
  });

export const getClinicPublicInfo = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().trim().min(1).max(160) }).parse(d))
  .handler(async ({ data }): Promise<PublicClinicInfo | null> => {
    const raw = data.id.trim();
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      if (raw === PUBLIC_SAMPLE_BUSINESS_ID || raw.toUpperCase() === "AURA") {
        return {
          id: PUBLIC_SAMPLE_BUSINESS_ID,
          ...AURA_FALLBACK_DETAILS,
          shortCode: "AURA",
          claimStatus: "claimed",
          indexable: true,
        };
      }
      return null;
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { resolveClinicByIdOrCode } = await import("@/lib/server/clinic-mode.server");
    const { readClinicClaim } = await import("@/lib/clinic-claim");
    const { isClinicIndexable } = await import("@/lib/clinic-seo");
    const { isPilotActive, readClinicPilot } = await import("@/lib/pilot-setup");
    const clinic = await resolveClinicByIdOrCode(db, raw);
    if (!clinic) return null;
    const callSettings = (clinic as { call_settings?: unknown }).call_settings;
    const claim = readClinicClaim(callSettings);
    const pilot = readClinicPilot(callSettings);
    const pilotActive = isPilotActive(callSettings);
    const input = toClinicInput(clinic as unknown as ClinicRow);
    const claimStatus = clinic.id === PUBLIC_SAMPLE_BUSINESS_ID ? "claimed" : claim.status;
    return {
      id: clinic.id,
      ...input,
      shortCode: clinic.test_code,
      claimStatus,
      ...(pilot ? { pilotStatus: pilot.status } : {}),
      indexable:
        clinic.id === PUBLIC_SAMPLE_BUSINESS_ID
          ? true
          : pilotActive &&
            isClinicIndexable({
              claimStatus,
              callSettings,
              doctors: input.doctors,
              notes: input.notes,
            }),
    };
  });

export type PublicDirectoryClinic = {
  id: string;
  slug: string;
  shortCode: string;
  name: string;
  address: string;
  phone: string;
  doctors: Array<{ name: string; specialty: string; fee: string }>;
  rating: number | null;
  reviews: number | null;
  createdAt: string;
};

export const listPublicDirectoryClinics = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicDirectoryClinic[]> => {
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return [];
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { buildClinicSlug } = await import("@/lib/ai-booking");
    const { namedProfessionals } = await import("@/lib/clinic");
    const { isPilotActive } = await import("@/lib/pilot-setup");
    const { data, error } = await db
      .from("clinics")
      .select("id,name,phone,address,doctors,test_code,call_settings,created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error || !data) return [];

    return data
      .filter(
        (row) =>
          row.id !== PUBLIC_SAMPLE_BUSINESS_ID &&
          typeof row.name === "string" &&
          row.name.trim() &&
          isPilotActive(row.call_settings),
      )
      .map((row) => {
        const input = toClinicInput(row as unknown as ClinicRow);
        const cs =
          row.call_settings && typeof row.call_settings === "object" && !Array.isArray(row.call_settings)
            ? (row.call_settings as Record<string, unknown>)
            : {};
        const rating = typeof cs["google_rating"] === "number" ? cs["google_rating"] : null;
        const reviews = typeof cs["google_reviews"] === "number" ? cs["google_reviews"] : null;
        const shortCode = row.test_code ?? "";
        const slug = shortCode ? buildClinicSlug(input.name, shortCode) : row.id;
        return {
          id: row.id,
          slug,
          shortCode,
          name: input.name,
          address: input.address,
          phone: input.phone,
          doctors: namedProfessionals(input.doctors).map((d) => ({
            name: d.name,
            specialty: d.specialty,
            fee: d.fee,
          })),
          rating,
          reviews,
          createdAt: row.created_at,
        };
      });
  },
);

export const getAuraDemoPortal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const role = auraRoleForCode(data.code);
    if (!role) throw new Error("Invalid access code.");
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      const preview = getLocalAuraPreview();
      return {
        localPreview: true,
        role,
        clinic: { name: preview.name },
        shortCode: role === "admin" ? preview.shortCode : null,
        details: role === "admin" ? preview : null,
        requests: [],
        conversations: [],
      };
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { loadClinicConversations } = await import("@/lib/server/portal-conversations.server");
    const [{ data: clinic, error: cErr }, { data: requests, error: rErr }] = await Promise.all([
      db.from("clinics").select(CLINIC_COLUMNS).eq("id", PUBLIC_SAMPLE_BUSINESS_ID).maybeSingle(),
      db
        .from("clinic_appointment_requests")
        .select("id,channel,patient_name,phone,doctor,preferred_time,reason,status,created_at")
        .eq("clinic_id", PUBLIC_SAMPLE_BUSINESS_ID)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (cErr || !clinic) throw new Error("Demo clinic portal is unavailable.");
    if (rErr) throw new Error("Couldn't load appointment requests.");
    const conversations = await loadClinicConversations(db, {
      id: clinic.id,
      testCode: clinic.test_code ?? "AURA",
    }).catch(() => []);
    return {
      localPreview: false,
      role,
      clinic: { name: clinic.name },
      shortCode: role === "admin" ? clinic.test_code : null,
      details: role === "admin" ? toClinicInput(clinic as unknown as ClinicRow) : null,
      requests: requests ?? [],
      conversations,
    };
  });

export const setAuraDemoStatus = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        code: z.string().min(1).max(40),
        id: z.string().uuid(),
        status: z.enum(["new", "confirmed", "cancelled"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!auraRoleForCode(data.code)) throw new Error("Invalid access code.");
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return { ok: true };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db
      .from("clinic_appointment_requests")
      .update({ status: data.status })
      .eq("id", data.id)
      .eq("clinic_id", PUBLIC_SAMPLE_BUSINESS_ID);
    if (error) throw new Error("Couldn't update the request.");
    return { ok: true };
  });

export const deleteAuraDemoRequest = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ code: z.string().min(1).max(40), id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    if (auraRoleForCode(data.code) !== "admin") throw new Error("Admin access code required.");
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return { ok: true };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db
      .from("clinic_appointment_requests")
      .delete()
      .eq("id", data.id)
      .eq("clinic_id", PUBLIC_SAMPLE_BUSINESS_ID);
    if (error) throw new Error("Couldn't delete the request.");
    return { ok: true };
  });

export const saveAuraDemoClinic = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        code: z.string().min(1).max(40),
        clinic: ClinicUpdateSchema,
        shortCode: z.string().max(20).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (auraRoleForCode(data.code) !== "admin") throw new Error("Admin access code required.");
    const clean = validateClinicPayload(data.clinic, false);
    const nextCode = data.shortCode?.trim().toUpperCase();
    if (nextCode !== undefined) {
      const codeErr = testCodeError(nextCode);
      if (codeErr) throw new Error(codeErr);
    }
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      const current = getLocalAuraPreview();
      const updated = setLocalAuraPreview({
        ...clean,
        shortCode: nextCode ?? current.shortCode,
      });
      return { ok: true, clinic: clean, shortCode: updated.shortCode };
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db
      .from("clinics")
      .update({
        ...clean,
        ...(nextCode ? { test_code: nextCode } : {}),
        hours: clean.hours as never,
        doctors: clean.doctors as never,
        updated_at: new Date().toISOString(),
      })
      .eq("id", PUBLIC_SAMPLE_BUSINESS_ID);
    if (error) {
      throw new Error(
        error.code === "23505"
          ? `Assistant code ${nextCode} is already in use.`
          : "Couldn't save clinic details.",
      );
    }
    return { ok: true, clinic: clean, shortCode: nextCode };
  });
