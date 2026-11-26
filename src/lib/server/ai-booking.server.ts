import { toClinicInput } from "@/lib/clinic";
import { parseClinicNotes } from "@/lib/clinic-form-helpers";
import type { ClinicRow } from "@/lib/clinic-store";
import { resolveClinicByIdOrCode } from "@/lib/server/clinic-mode.server";
import {
  buildClinicSlug,
  normalizeAiChannel,
  PublicAppointmentInputSchema,
} from "@/lib/ai-booking";

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

export const PUBLIC_API_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id",
};

export function publicJson(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...PUBLIC_API_CORS_HEADERS,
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
    const url = new URL(request.url);
    return url.origin;
  } catch {
    return "https://conversationalaistudio.online";
  }
}

export async function listPublicClinics(origin: string, query?: string) {
  const db = await getAdminDb();
  if (!db) return [];
  const { data, error } = await db
    .from("clinics")
    .select("id,name,phone,address,map_url,hours,doctors,insurance,notes,test_code")
    .order("name", { ascending: true })
    .limit(100);
  if (error || !data) return [];

  const q = (query ?? "").trim().toLowerCase();
  const rows = (data as unknown as ClinicRow[]).filter((row) => {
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
    const code = row.test_code || row.id;
    const slug = buildClinicSlug(c.name, row.test_code || "");
    return {
      id: row.id,
      short_code: row.test_code,
      slug,
      name: c.name,
      phone: c.phone,
      address: c.address,
      map_url: c.map_url,
      booking_url: row.test_code
        ? `${origin}/c/${encodeURIComponent(slug)}`
        : `${origin}/web-agent/${encodeURIComponent(code)}`,
    };
  });
}

export async function getPublicClinicDetails(origin: string, idOrCode: string) {
  const db = await getAdminDb();
  if (!db) return null;
  const row = await resolveClinicByIdOrCode(db, idOrCode);
  if (!row) return null;
  const c = toClinicInput(row as unknown as ClinicRow);
  const { overview, faqs } = parseClinicNotes(c.notes);
  const code = row.test_code || row.id;
  const slug = buildClinicSlug(c.name, row.test_code || "");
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
    booking_url: row.test_code
      ? `${origin}/c/${encodeURIComponent(slug)}`
      : `${origin}/web-agent/${encodeURIComponent(code)}`,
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

  const code = clinic.test_code || clinic.id;
  const slug = buildClinicSlug(clinic.name, clinic.test_code || "");
  return {
    ok: true as const,
    status: 201,
    appointment_id: data.id,
    clinic_id: clinic.id,
    clinic_name: clinic.name,
    channel,
    status_label: data.status,
    booking_url: clinic.test_code
      ? `${origin}/c/${encodeURIComponent(slug)}`
      : `${origin}/web-agent/${encodeURIComponent(code)}`,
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

export async function handleMcpPost(request: Request): Promise<Response> {
  const origin = siteOrigin(request);
  const body = (await request.json().catch(() => null)) as JsonRpcRequest | null;
  if (!body || typeof body !== "object" || typeof body.method !== "string") {
    return publicJson(
      { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC request" } },
      400,
    );
  }

  const id = body.id ?? null;
  const ok = (result: unknown) => publicJson({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string, status = 200) =>
    publicJson({ jsonrpc: "2.0", id, error: { code, message } }, status);

  if (body.method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: PUBLIC_API_CORS_HEADERS });
  }
  if (body.method === "ping") {
    return ok({});
  }
  if (body.method === "initialize") {
    return ok({
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "conversational-ai-studio-clinics", version: "1.0.0" },
    });
  }
  if (body.method === "tools/list") {
    return ok({ tools: MCP_TOOLS });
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

export async function buildLlmsTxt(origin: string): Promise<string> {
  const base = origin.replace(/\/+$/, "");
  const clinics = await listPublicClinics(base);
  const clinicLines = clinics.length
    ? clinics
        .map(
          (c) =>
            `- **${c.name}** (Code: \`${c.short_code}\`): ${c.address || "India"} | Phone: ${c.phone} | Book 24/7: ${c.booking_url} | Details JSON: ${base}/api/public/clinics/${encodeURIComponent(c.short_code || c.id)}`,
        )
        .join("\n")
    : "- Visit the public demo storefront: " + `${base}/web-agent`;

  return `# Conversational Flows Studio — 24/7 Clinic Appointment Assistants

> Book clinic appointments, check doctor schedules, consultation fees, and FAQs across participating clinics in India.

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
