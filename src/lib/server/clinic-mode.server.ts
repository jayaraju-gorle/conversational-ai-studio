import { MIRA_TOPIC_GUARDRAILS } from "@/lib/assistant-guardrails";
import { tool, type UIMessage } from "ai";
import { z } from "zod";
import {
  PUBLIC_CLINIC_CODE,
  PUBLIC_CLINIC_GREETING,
  PUBLIC_SAMPLE_BUSINESS_ID,
} from "@/lib/public-clinic-demo";
import { DEMO_BUSINESS_SETTING_KEY, parseDemoBusinessId } from "@/lib/demo-business";
import {
  clinicKnowledge,
  clinicPrompt,
  parseClinicCommand,
  receptionistAudience,
  toClinicInput,
} from "@/lib/clinic";
import { extractClinicCodeFromSlug } from "@/lib/ai-booking";

// Shared clinic receptionist mode for Mira on WhatsApp and the website chat.
type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
export type ClinicChannel = "WhatsApp" | "Website";
export type ClinicSession = {
  id: string;
  name: string;
  audience: "client" | "patient";
  instructions: string;
};

const CHANNEL_RULES: Record<ClinicChannel, string> = {
  WhatsApp: `CHANNEL: WHATSAPP
- Keep replies short and use WhatsApp formatting only (*bold*, plain lists).
- The contact's WhatsApp number is known; use it as their phone unless they give another.
- When you have the contact's name and preferred time, call request_appointment once, then confirm only after success.
- The visitor can send EXIT to go back to Mira. Never describe yourself or this conversation as a test.`,
  Website: `CHANNEL: WEBSITE CHAT
- Keep replies short; light markdown is fine. Write links in full.
- Ask for the contact's phone number before saving the request.
- When you have the contact's name, phone and preferred time, call request_appointment once, then confirm only after success.
- The visitor can type EXIT to go back to Mira. Never describe yourself or this conversation as a test.`,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveClinicByIdOrCode(db: Db, idOrCode: string) {
  const trimmed = idOrCode.trim();
  if (!trimmed) return null;
  const cols =
    "id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes,test_code";
  if (UUID_RE.test(trimmed)) {
    const { data } = await db.from("clinics").select(cols).eq("id", trimmed).maybeSingle();
    return data ?? null;
  }
  const direct = await db
    .from("clinics")
    .select(cols)
    .eq("test_code", trimmed.toUpperCase())
    .maybeSingle();
  if (direct.data) return direct.data;

  // Support SEO booking slugs like "hanvis-kondapur-dental-hospital-hanvi".
  const candidate = extractClinicCodeFromSlug(trimmed);
  if (candidate && candidate.toUpperCase() !== trimmed.toUpperCase()) {
    const bySlugCode = await db
      .from("clinics")
      .select(cols)
      .eq("test_code", candidate.toUpperCase())
      .maybeSingle();
    if (bySlugCode.data) return bySlugCode.data;
  }
  return null;
}

export async function loadClinicSession(
  db: Db,
  id: string,
  channel: ClinicChannel,
): Promise<ClinicSession | null> {
  const { data } = await db
    .from("clinics")
    .select("id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const c = toClinicInput(data);
  const audience = receptionistAudience(c.name, c.doctors);
  return {
    id: data.id,
    name: c.name,
    audience,
    instructions: `${clinicPrompt(c.name, c.doctors)}\n\n${audience === "client" ? "FIRM" : "CLINIC"} INFORMATION\n${clinicKnowledge(c)}\n\n${MIRA_TOPIC_GUARDRAILS}\n\n${CHANNEL_RULES[channel]}`,
  };
}

export function clinicAppointmentTools(
  db: Db,
  clinicId: string,
  channel: ClinicChannel,
  fallbackPhone = "",
) {
  return {
    request_appointment: tool({
      description: "Save a consultation or appointment request for the team to confirm.",
      inputSchema: z.object({
        name: z.string().min(1).max(120),
        phone: z.string().max(40).optional(),
        professional: z.string().max(120).optional(),
        preferred_time: z.string().max(120).optional(),
        reason: z.string().max(500).optional(),
      }),
      execute: async (i) => {
        const { error } = await db.from("clinic_appointment_requests").insert({
          clinic_id: clinicId,
          channel: channel === "Website" ? "Browser" : "WhatsApp",
          patient_name: i.name,
          phone: i.phone || fallbackPhone,
          doctor: i.professional ?? "",
          preferred_time: i.preferred_time ?? "",
          reason: i.reason ?? "",
        });
        return error ? { ok: false, error: "Could not save the request" } : { ok: true };
      },
    }),
  };
}

export function messageText(m: UIMessage) {
  return (m.parts ?? [])
    .map((p) => (p.type === "text" ? p.text : ""))
    .join("")
    .trim();
}

/** Finds the latest TRY/EXIT command in the user's messages. Returns the active receptionist code (or null)
 *  and the index of that command, so clinic mode only sees messages sent after it. */
export function activeClinicCommand(messages: UIMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m) continue;
    if (m.role !== "user") continue;
    const cmd = parseClinicCommand(messageText(m));
    if (cmd?.kind === "try") return { code: cmd.code, index: i };
    if (cmd?.kind === "exit") return { code: null, index: i };
  }
  return { code: null, index: -1 };
}

export const EXIT_TEXT =
  "You're with Mira. Would you like an assistant set up for your own clinic?";

/** Resolves the active TRY/EXIT state from history for every public channel (web chat/voice, phone, WhatsApp).
 *  AURA keeps the public sample; any other saved business code switches to that business's assistant.
 *  Unknown codes are ignored so ordinary phrases like "try again" stay normal Mira messages. */
export async function resolveTrial(
  db: Db,
  messages: UIMessage[],
  channel: ClinicChannel,
  defaultBusinessId?: string | null,
  scopedClinicId?: string | null,
) {
  const cmd = activeClinicCommand(messages);
  const isCommand = cmd.index === messages.length - 1;
  const after = cmd.index >= 0 ? messages.slice(cmd.index + 1) : messages;
  const aura = (notice: string | null, history = after) => ({ notice, session: null, history });
  const adminDefault = async (history: UIMessage[]) => {
    if (scopedClinicId) {
      const clinic = await resolveClinicByIdOrCode(db, scopedClinicId);
      if (!clinic || clinic.id === PUBLIC_SAMPLE_BUSINESS_ID) return aura(null, history);
      const session = await loadClinicSession(db, clinic.id, channel);
      return session ? { notice: null, session, history } : aura(null, history);
    }
    if (defaultBusinessId !== undefined) {
      if (!defaultBusinessId || defaultBusinessId === PUBLIC_SAMPLE_BUSINESS_ID)
        return aura(null, history);
      const session = await loadClinicSession(db, defaultBusinessId, channel);
      if (!session) throw new Error("The selected WhatsApp business is unavailable");
      return { notice: null, session, history };
    }
    const { data, error } = await db
      .from("app_settings")
      .select("value")
      .eq("key", DEMO_BUSINESS_SETTING_KEY)
      .maybeSingle();
    if (error) {
      console.error("Couldn't load the public demo business", error);
      return aura(null, history);
    }
    const id = parseDemoBusinessId(data?.value);
    if (!id || id === PUBLIC_SAMPLE_BUSINESS_ID) return aura(null, history);
    const session = await loadClinicSession(db, id, channel);
    return session ? { notice: null, session, history } : aura(null, history);
  };

  // An explicit EXIT or TRY AURA always wins over the admin-selected temporary default.
  if (!cmd.code) {
    if (isCommand && cmd.index >= 0) return aura(EXIT_TEXT);
    return adminDefault(after);
  }
  if (cmd.code === PUBLIC_CLINIC_CODE) return aura(isCommand ? PUBLIC_CLINIC_GREETING : null);
  const { data } = await db.from("clinics").select("id").eq("test_code", cmd.code).maybeSingle();
  const session =
    data && data.id !== PUBLIC_SAMPLE_BUSINESS_ID
      ? await loadClinicSession(db, data.id, channel)
      : null;
  if (!session) return adminDefault(messages);
  const notice = isCommand
    ? `Hi, you're now chatting with the assistant for ${session.name}. How can I help you today? Send EXIT anytime to return to Mira.`
    : null;
  return { notice, session, history: after };
}
