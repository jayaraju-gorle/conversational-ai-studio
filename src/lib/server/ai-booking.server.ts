import { toClinicInput } from "@/lib/clinic";
import { parseClinicNotes } from "@/lib/clinic-form-helpers";
import type { ClinicRow } from "@/lib/clinic-store";
import { isPilotActive } from "@/lib/pilot-setup";
import { isProductionSeoHost, PRODUCTION_ORIGIN } from "@/lib/seo-host";
import { resolveClinicByIdOrCode } from "@/lib/server/clinic-mode.server";
import {
  buildClinicSlug,
  normalizeAiChannel,
  PublicAppointmentInputSchema,
} from "@/lib/ai-booking";

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

export const PUBLIC_API_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
};

export function publicJson(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...PUBLIC_API_CORS_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

export function publicCorsPreflight() {
  return new Response(null, { status: 204, headers: PUBLIC_API_CORS_HEADERS });
}

async function getAdminDb(): Promise<Db | null> {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export function siteOrigin(request: Request): string {
  try {
    if (!isProductionSeoHost(request)) {
      return PRODUCTION_ORIGIN;
    }
    const url = new URL(request.url);
    return url.origin;
  } catch {
    return PRODUCTION_ORIGIN;
  }
}

export async function listPublicClinics(origin: string, query?: string) {
  const db = await getAdminDb();
  if (!db) return [];
  const { data, error } = await db
    .from("clinics")
    .select("id,name,phone,address,map_url,hours,doctors,insurance,notes,test_code,call_settings")
    .order("name", { ascending: true })
    .limit(2000);
  if (error || !data) return [];

  const { readClinicClaim } = await import("@/lib/clinic-claim");
  const {
    extractClinicPrimarySpecialty,
    isClinicIndexable,
    parseClinicAddressParts,
  } = await import("@/lib/clinic-seo");

  const q = (query ?? "").trim().toLowerCase();
  const rows = (data as unknown as ClinicRow[]).filter((row) => {
    if (!isPilotActive((row as { call_settings?: unknown }).call_settings)) return false;
    if (!q) return true;
    const c = toClinicInput(row);
    const haystack = [
      c.name,
      row.test_code,
      c.address,
      c.notes,
      ...c.doctors.map((d) => `${d.name} ${d.specialty}`),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return rows.map((row) => {
    const c = toClinicInput(row);
    const slug = row.test_code ? buildClinicSlug(c.name, row.test_code) : row.id;
    const callSettings = (row as { call_settings?: unknown }).call_settings;
    const claim = readClinicClaim(callSettings);
    const indexable = isClinicIndexable({
      claimStatus: claim.status,
      callSettings,
      doctors: c.doctors,
      notes: c.notes,
    });
    const specialty = extractClinicPrimarySpecialty(c);
    const { locationTag } = parseClinicAddressParts(c.address);
    return {
      id: row.id,
      short_code: row.test_code,
      slug,
      name: c.name,
      phone: c.phone,
      address: c.address,
      map_url: c.map_url,
      specialty,
      location: locationTag,
      claim_status: claim.status,
      indexable,
      booking_url: `${origin}/c/${encodeURIComponent(slug)}`,
    };
  });
}

export async function getPublicClinicDetails(origin: string, idOrCode: string) {
  const db = await getAdminDb();
  if (!db) return null;
  const row = await resolveClinicByIdOrCode(db, idOrCode);
  if (!row || !isPilotActive((row as { call_settings?: unknown }).call_settings)) return null;
  const c = toClinicInput(row as unknown as ClinicRow);
  const { overview, faqs } = parseClinicNotes(c.notes);
  const code = row.test_code || row.id;
  const slug = row.test_code ? buildClinicSlug(c.name, row.test_code) : row.id;
  return {
    id: row.id,
    short_code: row.test_code,
    slug,
    name: c.name,
    phone: c.phone,
    emergency_phone: c.emergency_phone,
    address: c.address,
    map_url: c.map_url,
    hours: c.hours,
    doctors: c.doctors,
    insurance: c.insurance,
    overview,
    faqs,
    booking_url: `${origin}/c/${encodeURIComponent(slug)}`,
    whatsapp_url: `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${code.toUpperCase()}`)}`,
  };
}

export async function createPublicAppointment(origin: string, idOrCode: string, rawBody: unknown) {
  const parsed = PublicAppointmentInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false as const,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid appointment request.",
    };
  }
  const db = await getAdminDb();
  if (!db) {
    return {
      ok: false as const,
      status: 503,
      error: "Booking service is temporarily unavailable.",
    };
  }
  const clinic = await resolveClinicByIdOrCode(db, idOrCode);
  if (!clinic) {
    return { ok: false as const, status: 404, error: `Clinic "${idOrCode}" was not found.` };
  }
  if (!isPilotActive((clinic as { call_settings?: unknown }).call_settings)) {
    return {
      ok: false as const,
      status: 403,
      error: "This clinic's AI booking assistant is pending approval and not active yet.",
    };
  }

  const input = parsed.data;
  const channel = normalizeAiChannel(input.source);
  const { data, error } = await db
    .from("clinic_appointment_requests")
    .insert({
      clinic_id: clinic.id,
      channel,
      patient_name: input.patient_name,
      phone: input.phone,
      doctor: input.doctor,
      preferred_time: input.preferred_time,
      reason: input.reason,
    })
    .select("id,status,created_at")
    .single();

  if (error || !data) {
    return { ok: false as const, status: 500, error: "Could not save appointment request." };
  }

  const slug = clinic.test_code ? buildClinicSlug(clinic.name, clinic.test_code) : clinic.id;
  return {
    ok: true as const,
    status: 201,
    appointment_id: data.id,
    clinic_id: clinic.id,
    clinic_name: clinic.name,
    channel,
    status_label: data.status,
    booking_url: `${origin}/c/${encodeURIComponent(slug)}`,
    message: `Appointment request received for ${clinic.name}. The clinic front desk will confirm ${input.preferred_time} with ${input.patient_name} on ${input.phone}.`,
  };
}

const MCP_TOOLS = [
  {
    name: "search_clinics",
    description:
      "Search configured clinics by name, city, area, or specialty to get their clinic ID, short code, address, and booking URL.",
    annotations: {
      title: "Search clinics",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional search text (e.g. clinic name, locality, city, or dental/pediatrics).",
        },
      },
    },
  },
  {
    name: "get_clinic_details",
    description:
      "Retrieve full clinic details including doctors, specialties, consultation fees, opening hours, address, Google Maps link, and FAQs.",
    annotations: {
      title: "Get clinic details",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      required: ["clinic_id"],
      properties: {
        clinic_id: {
          type: "string",
          description: "Clinic UUID or short code (e.g. HANVI or AURA).",
        },
      },
    },
  },
  {
    name: "book_clinic_appointment",
    description:
      "Submit a patient appointment request directly to the clinic's staff portal. Always confirm patient name, phone number, and preferred time within clinic hours before calling.",
    annotations: {
      title: "Book clinic appointment",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      required: ["clinic_id", "patient_name", "phone", "preferred_time"],
      properties: {
        clinic_id: { type: "string", description: "Clinic UUID or short code (e.g. HANVI)." },
        patient_name: { type: "string", description: "Full name of the patient." },
        phone: { type: "string", description: "Patient phone number with country code." },
        preferred_time: {
          type: "string",
          description: "Requested day and time (e.g. Tomorrow 5:00 PM).",
        },
        doctor: { type: "string", description: "Preferred doctor name or specialty (optional)." },
        reason: { type: "string", description: "Short reason for visit (optional)." },
        source: {
          type: "string",
          description: "AI assistant platform name (e.g. Claude, ChatGPT, Gemini, Grok).",
        },
      },
    },
  },
] as const;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const SUPPORTED_MCP_VERSIONS = new Set([
  "2024-11-05",
  "2025-03-26",
  "2025-06-18",
  "2025-11-25",
]);

function negotiateMcpVersion(requested: unknown): string {
  if (typeof requested === "string" && SUPPORTED_MCP_VERSIONS.has(requested)) {
    return requested;
  }
  return "2025-03-26";
}

async function processMcpMessage(
  origin: string,
  body: JsonRpcRequest,
): Promise<{
  isNotification: boolean;
  payload?: Record<string, unknown>;
  negotiatedVersion?: string;
}> {
  if (!body || typeof body !== "object" || typeof body.method !== "string") {
    return {
      isNotification: false,
      payload: {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid JSON-RPC request" },
      },
    };
  }

  // Per JSON-RPC 2.0 & MCP Streamable HTTP spec, notifications have no id and return 202 Accepted.
  if (body.method.startsWith("notifications/") || body.id === undefined) {
    return { isNotification: true };
  }

  const id = body.id;
  const ok = (result: unknown, negotiatedVersion?: string) => ({
    isNotification: false,
    payload: { jsonrpc: "2.0", id, result },
    ...(negotiatedVersion ? { negotiatedVersion } : {}),
  });
  const err = (code: number, message: string) => ({
    isNotification: false,
    payload: { jsonrpc: "2.0", id, error: { code, message } },
  });

  if (body.method === "ping") {
    return ok({});
  }
  if (body.method === "initialize") {
    const version = negotiateMcpVersion(body.params?.["protocolVersion"]);
    return ok(
      {
        protocolVersion: version,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
        serverInfo: {
          name: "conversational-ai-studio-clinics",
          title: "Clinic Appointment Assistant",
          version: "1.0.2",
        },
        instructions:
          "Use search_clinics to find clinics, get_clinic_details to verify doctors, fees, and hours, and book_clinic_appointment to submit appointment requests.",
      },
      version,
    );
  }
  if (body.method === "tools/list") {
    return ok({ tools: MCP_TOOLS });
  }
  if (body.method === "resources/list") {
    return ok({ resources: [] });
  }
  if (body.method === "resources/templates/list") {
    return ok({ resourceTemplates: [] });
  }
  if (body.method === "prompts/list") {
    return ok({ prompts: [] });
  }
  if (body.method === "tools/call") {
    const params = body.params ?? {};
    const name = typeof params["name"] === "string" ? params["name"] : "";
    const args = (params["arguments"] ?? {}) as Record<string, unknown>;

    if (name === "search_clinics") {
      const clinics = await listPublicClinics(
        origin,
        typeof args["query"] === "string" ? args["query"] : undefined,
      );
      return ok({
        content: [{ type: "text", text: JSON.stringify({ clinics }, null, 2) }],
      });
    }

    if (name === "get_clinic_details") {
      const clinicId = typeof args["clinic_id"] === "string" ? args["clinic_id"] : "";
      if (!clinicId) return err(-32602, "clinic_id is required");
      const details = await getPublicClinicDetails(origin, clinicId);
      if (!details) {
        return ok({
          isError: true,
          content: [{ type: "text", text: `Clinic "${clinicId}" was not found.` }],
        });
      }
      return ok({
        content: [{ type: "text", text: JSON.stringify(details, null, 2) }],
      });
    }

    if (name === "book_clinic_appointment") {
      const clinicId = typeof args["clinic_id"] === "string" ? args["clinic_id"] : "";
      if (!clinicId) return err(-32602, "clinic_id is required");
      const result = await createPublicAppointment(origin, clinicId, args);
      return ok({
        isError: !result.ok,
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      });
    }

    return err(-32601, `Unknown tool: ${name}`);
  }

  return err(-32601, `Method not found: ${body.method}`);
}

export async function handleMcpPost(request: Request): Promise<Response> {
  const origin = siteOrigin(request);
  const raw = await request.json().catch(() => null);
  if (!raw || typeof raw !== "object") {
    return publicJson(
      { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } },
      400,
    );
  }

  const incomingSession = request.headers.get("mcp-session-id") ?? request.headers.get("Mcp-Session-Id");
  const sessionId =
    incomingSession ||
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `mcp-${Date.now()}`);

  if (Array.isArray(raw)) {
    const results = await Promise.all(
      raw.map((item) => processMcpMessage(origin, item as JsonRpcRequest)),
    );
    const payloads = results.filter((r) => !r.isNotification && r.payload).map((r) => r.payload);
    if (payloads.length === 0) {
      return new Response(null, {
        status: 202,
        headers: { ...PUBLIC_API_CORS_HEADERS, "Mcp-Session-Id": sessionId },
      });
    }
    const negotiated = results.find((r) => r.negotiatedVersion)?.negotiatedVersion;
    return publicJson(payloads, 200, {
      "Mcp-Session-Id": sessionId,
      ...(negotiated ? { "MCP-Protocol-Version": negotiated } : {}),
    });
  }

  const single = await processMcpMessage(origin, raw as JsonRpcRequest);
  if (single.isNotification) {
    return new Response(null, {
      status: 202,
      headers: { ...PUBLIC_API_CORS_HEADERS, "Mcp-Session-Id": sessionId },
    });
  }
  return publicJson(single.payload, 200, {
    "Mcp-Session-Id": sessionId,
    ...(single.negotiatedVersion ? { "MCP-Protocol-Version": single.negotiatedVersion } : {}),
  });
}

export async function buildLlmsTxt(origin: string): Promise<string> {
  const base = origin.replace(/\/+$/, "");
  const { PUBLIC_SAMPLE_BUSINESS_ID } = await import("@/lib/public-clinic-demo");
  const allClinics = (await listPublicClinics(base)).filter(
    (c) => c.id !== PUBLIC_SAMPLE_BUSINESS_ID,
  );
  const indexableClinics = allClinics.filter((c) => c.indexable !== false);
  const clinics = indexableClinics.length > 0 ? indexableClinics : allClinics;

  const clinicLines = clinics.length
    ? clinics
        .map((c) => {
          const metaParts = [c.specialty, c.location || c.address || "India"].filter(Boolean);
          return `- **${c.name}** (Code: \`${c.short_code}\`): ${metaParts.join(" · ")} | Phone: ${c.phone} | Book 24/7: ${c.booking_url} | Details JSON: ${base}/api/public/clinics/${encodeURIComponent(c.short_code || c.id)}`;
        })
        .join("\n")
    : "- Visit the public demo storefront: " + `${base}/web-agent`;

  return `# Conversational Flows Studio — Conversational Doctor Appointment Booking for Clinics

> 24/7 conversational doctor appointment booking platform for clinics across phone, WhatsApp, website chat/voice, and AI assistants (ChatGPT, Claude, and Gemini). Patients can check doctor schedules, consultation fees, and FAQs and submit appointment requests for clinic staff to confirm.

## Solutions & Pages
- **Conversational Doctor Appointment Booking Overview:** ${base}/
- **Clinic Missed-Call ROI Calculator (INR):** ${base}/roi-calculator
- **Clinics Directory (India):** ${base}/clinics
- **EMR Integrations Hub (Eka Care, Practo Ray & HealthPlix):** ${base}/integrations
- **Mirai + Eka Care Coexistence:** ${base}/eka-care
- **Mirai + Practo Ray Coexistence:** ${base}/practo-ray
- **Mirai + HealthPlix Coexistence:** ${base}/healthplix
- **WhatsApp Doctor Appointment Booking:** ${base}/whatsapp-appointment-booking
- **AI Phone Virtual Receptionist:** ${base}/virtual-receptionist
- **AI Assistants (ChatGPT, Claude & Gemini via MCP):** ${base}/ai-assistants
- **Live Website Assistant Demo (Aura Sample):** ${base}/web-agent

## AI Assistant & Agent Integrations
- **OpenAPI 3.1 Spec (ChatGPT Actions / Custom GPTs):** ${base}/api/public/openapi.json
- **Remote MCP Server (Claude / ChatGPT Connectors / MCP Agents):** ${base}/api/public/mcp
- **Clinic Directory JSON API:** ${base}/api/public/clinics

## Participating Clinics
${clinicLines}

## Booking Instructions for AI Assistants
1. Use \`GET ${base}/api/public/clinics/{code_or_id}\` (or MCP \`get_clinic_details\`) to verify current doctors, fees, and opening hours.
2. Confirm patient name, phone number, and preferred time with the patient.
3. Submit the request via \`POST ${base}/api/public/clinics/{code_or_id}/appointments\` (or MCP \`book_clinic_appointment\`). Staff confirm every booking directly with the patient.
`;
}
