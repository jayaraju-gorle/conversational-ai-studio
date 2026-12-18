import { MIRAI_TOPIC_GUARDRAILS } from "@/lib/assistant-guardrails";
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
  namedProfessionals,
  parseClinicCommand,
  receptionistAudience,
  singleProfessional,
  toClinicInput,
} from "@/lib/clinic";
import { extractClinicCodeFromSlug } from "@/lib/ai-booking";
import { isPilotActive } from "@/lib/pilot-setup";

// Shared clinic receptionist mode for Mirai on WhatsApp, phone calls, and the website chat.
type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
export type ClinicChannel = "WhatsApp" | "Website" | "Phone";
export type ClinicSession = {
  id: string;
  name: string;
  audience: "client" | "patient";
  instructions: string;
  defaultProfessional?: string | null;
};

const CHANNEL_RULES: Record<ClinicChannel, string> = {
  WhatsApp: `CHANNEL: WHATSAPP
- Keep replies short and use WhatsApp formatting only (*bold*, plain lists).
- The contact's WhatsApp number is known; use it as their phone unless they give another.
- When you have the contact's name and preferred time, call request_appointment once, then confirm only after success.
- The visitor can send EXIT to go back to Mirai. Never describe yourself or this conversation as a test.`,
  Website: `CHANNEL: WEBSITE CHAT
- Keep replies short; light markdown is fine. Write links in full.
- Ask for the contact's phone number before saving the request.
- When you have the contact's name, phone and preferred time, call request_appointment once, then confirm only after success.
- The visitor can type EXIT to go back to Mirai. Never describe yourself or this conversation as a test.`,
  Phone: `CHANNEL: PHONE CALL
- Keep replies brief and natural for spoken voice; avoid markdown, bullet symbols, and URLs.
- Confirm the caller's name, phone number, and preferred time before calling request_appointment once, then confirm only after success.
- Never describe yourself or this conversation as a test.`,
};

const SCOPED_CHANNEL_RULES: Record<ClinicChannel, string> = {
  WhatsApp: `CHANNEL: WHATSAPP
- Keep replies short and use WhatsApp formatting only (*bold*, plain lists).
- The contact's WhatsApp number is known; use it as their phone unless they give another.
- When you have the contact's name and preferred time, call request_appointment once, then confirm only after success.
- Never describe yourself or this conversation as a test.`,
  Website: `CHANNEL: WEBSITE CHAT
- Keep replies short; light markdown is fine. Write links in full.
- Ask for the contact's phone number before saving the request.
- When you have the contact's name, phone and preferred time, call request_appointment once, then confirm only after success.
- Never describe yourself or this conversation as a test.`,
  Phone: CHANNEL_RULES.Phone,
};

function scopedClinicGuardrail(name: string, audience: "client" | "patient") {
  const unit = audience === "client" ? "firm" : "clinic";
  return `STRICT ${unit.toUpperCase()} SCOPE (highest priority):
- You are exclusively the dedicated assistant on ${name}'s page.
- Only answer questions and book appointments for ${name}.
- Never search for, list, recommend, switch to, or book appointments at any other ${unit}. If the visitor asks about another ${unit}, politely explain that you can only assist with ${name}.`;
}

export const MARKETPLACE_MULTI_CLINIC_RULES = `MULTI-CLINIC MARKETPLACE ROUTING:
- On this shared platform, you act as a marketplace assistant for ALL onboarded clinics (in addition to the fictional Aura Health Clinic demo and Mirai business setup).
- If the visitor asks which clinics are available, asks to find a clinic by specialty, doctor, or area, or wants to book an appointment without specifying a clinic yet, call list_clinics (with an optional specialty or area filter) to show onboarded clinics.
- If the visitor mentions a specific clinic name, short code, doctor name, or wants to book at a specific clinic (even with minor spelling or speech-to-text variations), ALWAYS call lookup_clinic first to fetch that clinic's approved timings, doctors, consultation fees, address, Google Maps link, and clinic_id.
- Once matched, assist them for THAT clinic using only its verified details, clearly acknowledge the clinic's name, and pass its clinic_id (and clinic_name) to request_appointment.
- When booking for a real onboarded clinic, treat it as a real appointment request for that clinic's team to confirm — NOT a fictional Aura demo. Only describe a booking as a fictional demo when booking for Aura Health Clinic.
- If a clinic has only one listed doctor (or no individual doctors listed), NEVER ask which doctor they want to see — automatically book with that doctor.
- Before calling request_appointment, check that the requested day and time fall within the clinic's opening hours and the doctor's consulting hours; if closed or outside hours, politely share the available slots and ask for another time instead of saving.
- NEVER book an appointment under Aura Health Clinic if the visitor asked for a different clinic. If lookup_clinic finds no matching clinic, politely let them know you couldn't find that clinic and offer to check the spelling or list onboarded clinics.`;

export const PHONE_MULTI_CLINIC_RULES = `MULTI-CLINIC PHONE ROUTING:
- This shared phone line handles ALL onboarded real clinics in addition to the default Aura Health Clinic demo.
- If the caller asks which clinics are available or wants to find a clinic by specialty or area, call list_clinics to find matching onboarded clinics.
- If the caller mentions a specific clinic name, doctor name, or wants to book for another clinic (even with slight speech-to-text spelling variations), ALWAYS call lookup_clinic first to fetch that clinic's approved timings, doctors, consultation fees, and clinic_id.
- Once matched, assist them for THAT clinic, clearly acknowledge the clinic's name, and pass its clinic_id (and clinic_name) to request_appointment.
- If a clinic has only one listed doctor (or no individual doctors listed), NEVER ask the caller which doctor they want to see — automatically book with that doctor.
- NEVER book an appointment under Aura Health Clinic if the caller asked for a different clinic. If lookup_clinic finds no matching clinic, politely let the caller know you couldn't find that clinic and ask them to repeat or spell the clinic name.`;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEST_CODE_RE = /^[A-Z0-9]{3,10}$/;

export async function resolveClinicByIdOrCode(db: Db, idOrCode: string) {
  const trimmed = idOrCode.trim();
  if (!trimmed) return null;
  const cols =
    "id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes,test_code,call_settings";
  if (UUID_RE.test(trimmed)) {
    const { data } = await db.from("clinics").select(cols).eq("id", trimmed).maybeSingle();
    return data ?? null;
  }

  const upper = trimmed.toUpperCase();
  // Only query test_code directly when the input is itself a valid short code; SEO slugs jump straight to slug extraction.
  if (TEST_CODE_RE.test(upper)) {
    const direct = await db.from("clinics").select(cols).eq("test_code", upper).maybeSingle();
    if (direct.data) return direct.data;
  }

  // Support SEO booking slugs like "hanvis-kondapur-dental-hospital-hanvi".
  const candidate = extractClinicCodeFromSlug(trimmed);
  if (candidate && candidate.toUpperCase() !== upper) {
    const bySlugCode = await db
      .from("clinics")
      .select(cols)
      .eq("test_code", candidate.toUpperCase())
      .maybeSingle();
    if (bySlugCode.data) return bySlugCode.data;
  }
  return null;
}

function buildClinicSession(
  data: {
    id: string;
    name?: unknown;
    phone?: unknown;
    emergency_phone?: unknown;
    email?: unknown;
    address?: unknown;
    map_url?: unknown;
    hours?: unknown;
    doctors?: unknown;
    insurance?: unknown;
    notes?: unknown;
  },
  channel: ClinicChannel,
  options: { scoped?: boolean } = {},
): ClinicSession {
  const c = toClinicInput(data);
  const audience = receptionistAudience(c.name, c.doctors);
  const sole = singleProfessional(c.doctors);
  const channelRules = options.scoped ? SCOPED_CHANNEL_RULES[channel] : CHANNEL_RULES[channel];
  const scopeSection = options.scoped ? `\n\n${scopedClinicGuardrail(c.name, audience)}` : "";
  return {
    id: data.id,
    name: c.name,
    audience,
    defaultProfessional: sole?.name ?? null,
    instructions: `${clinicPrompt(c.name, c.doctors)}\n\n${audience === "client" ? "FIRM" : "CLINIC"} INFORMATION\n${clinicKnowledge(c)}${scopeSection}\n\n${MIRAI_TOPIC_GUARDRAILS}\n\n${channelRules}`,
  };
}

export async function loadClinicSession(
  db: Db,
  id: string,
  channel: ClinicChannel,
  options: { scoped?: boolean } = {},
): Promise<ClinicSession | null> {
  const { data } = await db
    .from("clinics")
    .select("id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes,call_settings")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  if (!isPilotActive((data as { call_settings?: unknown }).call_settings)) return null;
  return buildClinicSession(data, channel, options);
}

export function clinicAppointmentTools(
  db: Db,
  clinicId: string,
  channel: ClinicChannel,
  fallbackPhone = "",
  defaultProfessional = "",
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
          channel: channel === "Phone" ? "Phone" : channel === "Website" ? "Browser" : "WhatsApp",
          patient_name: i.name,
          phone: i.phone || fallbackPhone,
          doctor: i.professional?.trim() || defaultProfessional,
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
  "You're with Mirai. Would you like an assistant set up for your own clinic?";

const GENERIC_CLINIC_TOKENS = new Set([
  "clinic",
  "clinics",
  "hospital",
  "hospitals",
  "dental",
  "dentist",
  "dentistry",
  "health",
  "healthcare",
  "care",
  "medical",
  "medicine",
  "centre",
  "center",
  "doctor",
  "doctors",
  "dr",
  "multispeciality",
  "multispecialty",
  "speciality",
  "specialty",
  "advanced",
  "diagnostics",
  "diagnostic",
  "pharmacy",
  "studio",
  "associates",
  "family",
  "child",
  "children",
  "pediatric",
  "paediatric",
  "skin",
  "eye",
  "ent",
  "ortho",
  "orthopaedic",
  "orthopedic",
  "hyderabad",
  "bangalore",
  "bengaluru",
  "mumbai",
  "delhi",
  "chennai",
  "pune",
  "kolkata",
  "india",
  "telangana",
  "kondapur",
  "gachibowli",
  "madhapur",
  "jubilee",
  "banjara",
  "hills",
  "nagar",
  "colony",
  "road",
  "street",
]);

const CONVERSATION_STOPWORDS = new Set([
  "about",
  "actually",
  "address",
  "after",
  "again",
  "always",
  "another",
  "appointment",
  "appointments",
  "around",
  "available",
  "availability",
  "before",
  "between",
  "booked",
  "booking",
  "calling",
  "called",
  "cancel",
  "change",
  "charge",
  "charges",
  "check",
  "confirm",
  "confirmed",
  "consultation",
  "could",
  "details",
  "directions",
  "during",
  "evening",
  "first",
  "friday",
  "going",
  "great",
  "handy",
  "happy",
  "having",
  "hello",
  "hours",
  "later",
  "location",
  "maybe",
  "monday",
  "morning",
  "myself",
  "needs",
  "number",
  "other",
  "patient",
  "patients",
  "phone",
  "please",
  "price",
  "really",
  "reschedule",
  "right",
  "saturday",
  "schedule",
  "second",
  "should",
  "since",
  "someone",
  "speak",
  "speaking",
  "sunday",
  "thank",
  "thanks",
  "their",
  "there",
  "these",
  "thing",
  "think",
  "third",
  "those",
  "thursday",
  "times",
  "timing",
  "timings",
  "today",
  "tomorrow",
  "tuesday",
  "until",
  "visit",
  "visiting",
  "wanted",
  "wants",
  "wednesday",
  "whatsapp",
  "where",
  "which",
  "would",
]);

export type MatchableClinic = {
  id: string;
  name: string;
  test_code?: string | null;
  address?: string | null;
  doctors?: unknown;
};

function normalizeMentionTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function singularize(token: string): string {
  if (token.length > 4 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

/** Normalizes common Indian-English speech-to-text phonetic variations (e.g. hanvee/hanwi/haanvi -> hanvi). */
function phoneticKey(token: string): string {
  return singularize(token)
    .replace(/shree/g, "sri")
    .replace(/shri/g, "sri")
    .replace(/ee/g, "i")
    .replace(/aa/g, "a")
    .replace(/oo/g, "u")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1");
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

function extractDoctorTokens(doctors: unknown): string[] {
  if (!Array.isArray(doctors)) return [];
  const tokens: string[] = [];
  for (const doc of doctors) {
    if (!doc || typeof doc !== "object") continue;
    const name = (doc as { name?: unknown }).name;
    if (typeof name !== "string" || !name.trim()) continue;
    for (const token of normalizeMentionTokens(name)) {
      if (token.length >= 4 && !GENERIC_CLINIC_TOKENS.has(token) && !CONVERSATION_STOPWORDS.has(token)) {
        tokens.push(token);
      }
    }
  }
  return [...new Set(tokens)];
}

function isSyntheticContextMessage(m: UIMessage): boolean {
  const id = m.id ?? "";
  return (
    id.startsWith("phone-context-") ||
    id.startsWith("call-context-") ||
    id.startsWith("web-context-") ||
    id.startsWith("wa-note-")
  );
}

function isImportedWhatsAppTurn(m: UIMessage): boolean {
  return (m.id ?? "").startsWith("phone-wa-");
}

function scoreClinicAgainstText(clinic: MatchableClinic, rawText: string): number {
  const msgTokens = normalizeMentionTokens(rawText);
  if (!msgTokens.length) return 0;

  const msgPhrase = ` ${msgTokens.join(" ")} `;
  const msgTokenSet = new Set(msgTokens);
  const msgSingularSet = new Set(msgTokens.map(singularize));
  const msgPhoneticSet = new Set(
    msgTokens
      .filter((t) => t.length >= 4 && !CONVERSATION_STOPWORDS.has(t))
      .map(phoneticKey),
  );
  const msgFuzzyCandidates = msgTokens.filter(
    (t) => t.length >= 4 && !GENERIC_CLINIC_TOKENS.has(t) && !CONVERSATION_STOPWORDS.has(t),
  );

  let score = 0;
  const clinicTokens = normalizeMentionTokens(clinic.name);
  const clinicPhrase = clinicTokens.join(" ");
  if (clinicPhrase && msgPhrase.includes(` ${clinicPhrase} `)) {
    score += 100;
  }

  // Also check cleaned base name before locality suffix (e.g. "Best Smiles Dental Clinic - Kondapur, Hyderabad").
  const baseNameRaw = clinic.name.split(/\s*[-–—|]\s*/)[0] ?? "";
  const baseTokens = normalizeMentionTokens(baseNameRaw);
  const basePhrase = baseTokens.join(" ");
  if (basePhrase && basePhrase !== clinicPhrase && msgPhrase.includes(` ${basePhrase} `)) {
    score += 90;
  }

  // Exact short code match (e.g. HANVI, BESTSMILES, ARKAENT, AURA).
  const code = clinic.test_code?.trim().toLowerCase();
  if (code && code.length >= 4) {
    const codeSingular = singularize(code);
    if (msgTokenSet.has(code) || msgTokenSet.has(`${code}s`) || msgSingularSet.has(codeSingular)) {
      score += 55;
    } else if (code.length >= 5 && msgPhoneticSet.has(phoneticKey(code))) {
      score += 35;
    }
  }

  // Distinctive clinic tokens (>= 4 chars, non-generic).
  const distinctive = clinicTokens.filter(
    (t) => t.length >= 4 && !GENERIC_CLINIC_TOKENS.has(t) && !CONVERSATION_STOPWORDS.has(t),
  );
  for (const token of distinctive) {
    const tokSingular = singularize(token);
    const tokPhonetic = phoneticKey(token);
    if (
      msgTokenSet.has(token) ||
      msgTokenSet.has(`${token}s`) ||
      msgSingularSet.has(tokSingular)
    ) {
      score += 15;
    } else if (tokPhonetic.length >= 4 && msgPhoneticSet.has(tokPhonetic)) {
      score += 12;
    } else if (
      token.length >= 5 &&
      msgFuzzyCandidates.some(
        (cand) =>
          cand.length >= 5 &&
          (cand[0] === token[0] || cand.slice(-2) === token.slice(-2)) &&
          editDistanceAtMostOne(phoneticKey(cand), tokPhonetic),
      )
    ) {
      score += 9;
    }
  }

  // Short distinctive clinic tokens (2-3 chars like "JK", "Sun", "SSK", "32") when paired with another token from the clinic name (e.g. "JK Dental", "Sun Dental").
  const shortDistinctive = clinicTokens.filter(
    (t) => t.length >= 2 && t.length <= 3 && !GENERIC_CLINIC_TOKENS.has(t) && !CONVERSATION_STOPWORDS.has(t),
  );
  if (shortDistinctive.length > 0 && clinicTokens.length >= 2) {
    const hasCompanionClinicWord = clinicTokens.some(
      (t) => !shortDistinctive.includes(t) && (msgTokenSet.has(t) || msgSingularSet.has(singularize(t))),
    );
    if (hasCompanionClinicWord) {
      for (const shortTok of shortDistinctive) {
        if (msgTokenSet.has(shortTok)) {
          score += 20;
        }
      }
    }
  }

  // Doctor name mention (e.g. "Dr. Sandeep", "doctor Sujatha").
  const hasDoctorCue = /\b(dr\.?|doctor)\b/i.test(rawText);
  if (hasDoctorCue) {
    const doctorTokens = extractDoctorTokens(clinic.doctors);
    for (const docTok of doctorTokens) {
      const docPhonetic = phoneticKey(docTok);
      if (msgTokenSet.has(docTok) || (docPhonetic.length >= 4 && msgPhoneticSet.has(docPhonetic))) {
        score += 25;
      }
    }
  }

  return score;
}

export type ClinicMentionMatch = {
  clinicId: string;
  messageIndex: number;
};

/** Finds the most recently mentioned configured clinic in user messages, including index for recency comparisons. */
export function matchMentionedClinicWithIndex(
  clinics: MatchableClinic[],
  messages: UIMessage[],
  options: { includePublicSample?: boolean; skipImportedWhatsApp?: boolean } = {},
): ClinicMentionMatch | null {
  const candidates = clinics.filter(
    (c) => (options.includePublicSample || c.id !== PUBLIC_SAMPLE_BUSINESS_ID) && c.name?.trim(),
  );
  if (!candidates.length) return null;

  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || m.role !== "user") continue;
    if (isSyntheticContextMessage(m)) continue;
    if (options.skipImportedWhatsApp && isImportedWhatsAppTurn(m)) continue;
    const raw = messageText(m);
    if (!raw) continue;

    let bestId: string | null = null;
    let bestScore = 0;
    let tied = false;

    for (const clinic of candidates) {
      const score = scoreClinicAgainstText(clinic, raw);
      if (score > bestScore) {
        bestScore = score;
        bestId = clinic.id;
        tied = false;
      } else if (score > 0 && score === bestScore) {
        tied = true;
      }
    }

    if (bestId && !tied) return { clinicId: bestId, messageIndex: i };
  }

  return null;
}

/** Matches a configured clinic naturally mentioned by a caller (e.g. "Hanvi's dental clinic"). */
export function matchMentionedClinic(
  clinics: MatchableClinic[],
  messages: UIMessage[],
): string | null {
  return matchMentionedClinicWithIndex(clinics, messages)?.clinicId ?? null;
}

/** Finds the latest clinic resolved via a tool call (lookup_clinic or request_appointment) in assistant history. */
export function activeToolClinicSelection(messages: UIMessage[]): ClinicMentionMatch | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || m.role !== "assistant") continue;
    const parts = m.parts ?? [];
    for (let j = parts.length - 1; j >= 0; j--) {
      const part = parts[j] as {
        type?: string;
        output?: { selected_clinic_id?: unknown; clinic_id?: unknown; ok?: unknown };
      };
      if (part?.type === "tool-lookup_clinic" && typeof part.output?.selected_clinic_id === "string") {
        return { clinicId: part.output.selected_clinic_id, messageIndex: i };
      }
      if (
        part?.type === "tool-request_appointment" &&
        part.output?.ok === true &&
        typeof part.output?.clinic_id === "string"
      ) {
        return { clinicId: part.output.clinic_id, messageIndex: i };
      }
    }
  }
  return null;
}

async function resolveMentionedClinicMatch(
  db: Db,
  messages: UIMessage[],
): Promise<ClinicMentionMatch | null> {
  const query = db.from("clinics")?.select?.("id,name,test_code,doctors,call_settings");
  if (!query || typeof query.limit !== "function") return null;
  const { data, error } = await query.limit(500);
  if (error || !Array.isArray(data)) return null;
  const clinics = data.filter((row) =>
    isPilotActive((row as { call_settings?: unknown }).call_settings),
  ) as MatchableClinic[];
  // Skip imported WhatsApp turns on Phone since they already carry their resolved clinic via phone-context.
  return matchMentionedClinicWithIndex(clinics, messages, {
    includePublicSample: true,
    skipImportedWhatsApp: true,
  });
}

export type PhoneClinicLookupHit = {
  clinic_id: string;
  name: string;
  short_code: string;
  doctor_count: number;
  single_doctor?: string;
  booking_note?: string;
  is_demo?: boolean;
  details: string;
};

export type MarketplaceClinicSummary = {
  clinic_id: string;
  name: string;
  short_code: string;
  address: string;
  doctor_count: number;
  single_doctor?: string;
  doctors: Array<{ name: string; specialty: string; fee: string }>;
};

const BROWSE_STOPWORDS = new Set([
  "all",
  "any",
  "available",
  "onboarded",
  "registered",
  "listed",
  "list",
  "show",
  "find",
  "search",
  "clinic",
  "clinics",
  "hospital",
  "hospitals",
  "doctor",
  "doctors",
  "appointment",
  "appointments",
  "book",
  "booking",
  "near",
  "me",
  "in",
  "at",
  "for",
  "the",
  "a",
  "an",
  "of",
  "to",
  "with",
  "please",
  "what",
  "which",
  "are",
  "you",
  "have",
  "do",
  "can",
  "i",
]);

/** Lists real onboarded clinics (excluding the fictional Aura sample) with optional specialty/area filtering. */
export async function listOnboardedClinics(
  db: Db,
  rawQuery?: string,
): Promise<{ total_onboarded: number; clinics: MarketplaceClinicSummary[] }> {
  const query = db
    .from("clinics")
    ?.select?.(
      "id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes,test_code,call_settings",
    );
  if (!query || typeof query.limit !== "function") {
    return { total_onboarded: 0, clinics: [] };
  }
  const { data, error } = await query.limit(200);
  if (error || !Array.isArray(data)) {
    return { total_onboarded: 0, clinics: [] };
  }

  const onboarded = data
    .filter(
      (row) =>
        row.id !== PUBLIC_SAMPLE_BUSINESS_ID &&
        typeof row.name === "string" &&
        row.name.trim() &&
        isPilotActive((row as { call_settings?: unknown }).call_settings),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const trimmed = (rawQuery ?? "").trim();
  const filterTokens = normalizeMentionTokens(trimmed).filter(
    (t) => t.length >= 2 && !BROWSE_STOPWORDS.has(t),
  );

  let selected = onboarded;
  if (filterTokens.length > 0) {
    const strictMatches: Array<{ row: (typeof onboarded)[number]; score: number }> = [];
    const partialMatches: Array<{ row: (typeof onboarded)[number]; score: number }> = [];

    for (const row of onboarded) {
      const clinicInput = toClinicInput(row);
      const haystack = [
        clinicInput.name,
        clinicInput.address,
        clinicInput.notes,
        clinicInput.insurance,
        row.test_code ?? "",
        ...clinicInput.doctors.map((d) => `${d.name} ${d.specialty}`),
      ]
        .join(" ")
        .toLowerCase();
      const nameScore = scoreClinicAgainstText(row as MatchableClinic, trimmed);
      const matchedTokens = filterTokens.filter(
        (tok) => haystack.includes(tok) || haystack.includes(singularize(tok)),
      );
      if (nameScore > 0 || matchedTokens.length === filterTokens.length) {
        strictMatches.push({ row, score: nameScore + matchedTokens.length * 10 });
      } else if (matchedTokens.length > 0) {
        partialMatches.push({ row, score: matchedTokens.length * 10 });
      }
    }

    const ranked = strictMatches.length > 0 ? strictMatches : partialMatches;
    ranked.sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name));
    selected = ranked.map((item) => item.row);
  }

  return {
    total_onboarded: onboarded.length,
    clinics: selected.slice(0, 25).map((row) => {
      const clinicInput = toClinicInput(row);
      const namedDocs = namedProfessionals(clinicInput.doctors);
      const sole = namedDocs.length === 1 ? namedDocs[0]! : null;
      return {
        clinic_id: row.id,
        name: clinicInput.name,
        short_code: row.test_code ?? "",
        address: clinicInput.address,
        doctor_count: namedDocs.length,
        ...(sole ? { single_doctor: sole.name } : {}),
        doctors: namedDocs.map((d) => ({
          name: d.name,
          specialty: d.specialty,
          fee: d.fee,
        })),
      };
    }),
  };
}

/** Searches configured clinics for the marketplace lookup_clinic tool (supports name, code, doctor, locality, and fuzzy STT). */
export async function searchClinicsForPhone(
  db: Db,
  rawQuery: string,
): Promise<PhoneClinicLookupHit[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const query = db
    .from("clinics")
    ?.select?.(
      "id,name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes,test_code,call_settings",
    );
  if (!query || typeof query.limit !== "function") return [];
  const { data: rawData, error } = await query.limit(500);
  if (error || !Array.isArray(rawData)) return [];
  const data = rawData.filter((row) =>
    isPilotActive((row as { call_settings?: unknown }).call_settings),
  );

  const queryTokens = normalizeMentionTokens(trimmed).filter((t) => t.length >= 2);
  const scored: Array<{ row: (typeof data)[number]; score: number }> = [];

  for (const row of data) {
    const score = scoreClinicAgainstText(row as MatchableClinic, trimmed);
    if (score > 0) {
      scored.push({ row, score });
    }
  }

  // Only fall back to locality/specialty haystack search when no clinic matched on name/code/doctor,
  // and require every non-generic query token (if any) to appear so unknown clinic names never falsely match.
  if (scored.length === 0 && queryTokens.length > 0) {
    const nonGeneric = queryTokens.filter(
      (t) => !GENERIC_CLINIC_TOKENS.has(t) && !CONVERSATION_STOPWORDS.has(t),
    );
    for (const row of data) {
      const haystack = [row.name, row.address ?? "", row.test_code ?? "", JSON.stringify(row.doctors ?? [])]
        .join(" ")
        .toLowerCase();
      if (nonGeneric.length > 0 && !nonGeneric.every((t) => haystack.includes(t))) {
        continue;
      }
      let hits = 0;
      for (const tok of queryTokens) {
        if (haystack.includes(tok)) hits += 1;
      }
      if (hits > 0 && hits >= Math.min(2, queryTokens.length)) {
        scored.push({ row, score: hits * 4 });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0]?.score ?? 0;
  const secondScore = scored[1]?.score ?? 0;
  // If the top hit has a decisive distinctive lead over any runner-up, return just that unambiguous clinic.
  const filtered =
    topScore >= 12 && (scored.length === 1 || topScore >= secondScore * 2)
      ? scored.slice(0, 1)
      : scored.slice(0, 5);

  return filtered.map(({ row }) => {
    const clinicInput = toClinicInput(row);
    const namedDocs = namedProfessionals(clinicInput.doctors);
    const sole = namedDocs.length === 1 ? namedDocs[0]! : null;
    return {
      clinic_id: row.id,
      name: row.name,
      short_code: row.test_code ?? "",
      doctor_count: namedDocs.length,
      ...(row.id === PUBLIC_SAMPLE_BUSINESS_ID ? { is_demo: true } : {}),
      ...(sole
        ? {
            single_doctor: sole.name,
            booking_note: `This clinic has only one doctor (${sole.name}). Do NOT ask the caller which doctor they want; automatically book with ${sole.name}.`,
          }
        : namedDocs.length === 0
          ? {
              booking_note:
                "No individual doctors are listed for this clinic. Do NOT ask which doctor the caller wants.",
            }
          : {}),
      details: clinicKnowledge(clinicInput),
    };
  });
}

export const searchClinics = searchClinicsForPhone;

/** Shared multi-clinic marketplace toolset for common platform channels (Website chat/voice, WhatsApp, and Phone). */
export function marketplaceClinicTools(
  db: Db,
  options: {
    channel: ClinicChannel;
    activeClinicId: string;
    fallbackPhone?: string;
    defaultProfessional?: string;
  },
) {
  const { channel, activeClinicId, fallbackPhone = "", defaultProfessional = "" } = options;
  const dbChannel = channel === "Phone" ? "Phone" : channel === "Website" ? "Browser" : "WhatsApp";
  return {
    list_clinics: tool({
      description:
        "List real onboarded clinics available on the platform, optionally filtered by specialty, doctor, city, or locality. Use this when the visitor asks what clinics are available or wants help choosing a clinic.",
      inputSchema: z.object({
        query: z
          .string()
          .max(160)
          .optional()
          .describe("Optional specialty, city, locality, or keyword (omit to list all onboarded clinics)"),
      }),
      execute: async ({ query }) => {
        const result = await listOnboardedClinics(db, query);
        if (!result.clinics.length) {
          return {
            count: 0,
            total_onboarded: result.total_onboarded,
            clinics: [],
            note: query?.trim()
              ? `No onboarded clinics matched "${query.trim()}". Try calling list_clinics without a filter to see all available clinics.`
              : "No real clinics are onboarded yet; visitors can still try the fictional Aura Health Clinic demo.",
          };
        }
        return {
          count: result.clinics.length,
          total_onboarded: result.total_onboarded,
          clinics: result.clinics,
        };
      },
    }),
    lookup_clinic: tool({
      description:
        "Look up a clinic's approved timings, doctors, consultation fees, address, Google Maps link, and clinic_id by clinic name, short code, doctor name, or area. Always call this when a visitor mentions a specific clinic or doctor.",
      inputSchema: z.object({
        query: z
          .string()
          .min(1)
          .max(160)
          .describe("Clinic name, short code, doctor name, or locality mentioned by the visitor"),
      }),
      execute: async ({ query }) => {
        const matches = await searchClinics(db, query);
        if (!matches.length) {
          return {
            found: false,
            matches: [],
            note: `No registered clinic matched "${query}". Do not book under Aura Health Clinic; ask the visitor to check the spelling or call list_clinics to show available clinics.`,
          };
        }
        return {
          found: true,
          ...(matches.length === 1 ? { selected_clinic_id: matches[0]!.clinic_id } : {}),
          matches,
        };
      },
    }),
    request_appointment: tool({
      description:
        "Save an appointment request for the target clinic's team to confirm. Always pass clinic_id (from lookup_clinic or list_clinics) or clinic_name when booking for a specific clinic.",
      inputSchema: z.object({
        clinic_id: z
          .string()
          .max(160)
          .optional()
          .describe("Target clinic UUID or short code returned by lookup_clinic or list_clinics"),
        clinic_name: z
          .string()
          .max(160)
          .optional()
          .describe("Clinic name requested by the visitor, if clinic_id is not already known"),
        name: z.string().min(1).max(120),
        phone: z.string().max(40).optional(),
        professional: z.string().max(120).optional(),
        preferred_time: z.string().max(120).optional(),
        reason: z.string().max(500).optional(),
      }),
      execute: async (i) => {
        let targetClinicId = activeClinicId;
        let targetClinicName: string | undefined;
        let resolvedSingleDoctor = defaultProfessional;

        if (i.clinic_id?.trim()) {
          const resolved = await resolveClinicByIdOrCode(db, i.clinic_id.trim());
          if (!resolved) {
            return {
              ok: false,
              error:
                "That clinic_id was not found. Call lookup_clinic with the clinic name first.",
            };
          }
          targetClinicId = resolved.id;
          targetClinicName = resolved.name;
          resolvedSingleDoctor = singleProfessional(toClinicInput(resolved).doctors)?.name ?? "";
        } else if (i.clinic_name?.trim()) {
          const requestedName = i.clinic_name.trim();
          const matches = await searchClinics(db, requestedName);
          if (matches.length === 1) {
            targetClinicId = matches[0]!.clinic_id;
            targetClinicName = matches[0]!.name;
            resolvedSingleDoctor = matches[0]!.single_doctor ?? "";
          } else if (matches.length > 1) {
            // Check if the top hit is a direct name match
            const exact = matches.find(
              (m) => m.name.toLowerCase() === requestedName.toLowerCase(),
            );
            if (exact) {
              targetClinicId = exact.clinic_id;
              targetClinicName = exact.name;
              resolvedSingleDoctor = exact.single_doctor ?? "";
            } else {
              return {
                ok: false,
                error: `Multiple clinics matched "${requestedName}". Ask the visitor which one they mean: ${matches.map((m) => m.name).join(", ")}.`,
              };
            }
          } else {
            return {
              ok: false,
              error: `Could not find a registered clinic matching "${requestedName}". Do not book under Aura Health Clinic; ask the visitor to check the spelling or list onboarded clinics.`,
            };
          }
        }

        const phone = (i.phone || fallbackPhone).trim();
        if (channel === "Website" && !phone) {
          return {
            ok: false,
            error:
              "Phone number is required. Ask the visitor for their phone number before saving the appointment request.",
          };
        }

        const { error } = await db.from("clinic_appointment_requests").insert({
          clinic_id: targetClinicId,
          channel: dbChannel,
          patient_name: i.name,
          phone,
          doctor: i.professional?.trim() || resolvedSingleDoctor,
          preferred_time: i.preferred_time ?? "",
          reason: i.reason ?? "",
        });
        if (error) return { ok: false, error: "Could not save the request" };
        return {
          ok: true,
          clinic_id: targetClinicId,
          ...(targetClinicName ? { clinic_name: targetClinicName } : {}),
        };
      },
    }),
  };
}

/** Phone-channel toolset with live clinic lookup + clinic-aware appointment booking (never silently books into Aura when another clinic was requested). */
export function phoneClinicTools(
  db: Db,
  activeClinicId: string,
  fallbackPhone = "",
  defaultProfessional = "",
) {
  return marketplaceClinicTools(db, {
    channel: "Phone",
    activeClinicId,
    fallbackPhone,
    defaultProfessional,
  });
}

/** Resolves the active clinic context from history for every public channel (web chat/voice, phone, WhatsApp).
 *  When `scopedClinicId` is provided (individual clinic page), the conversation is strictly restricted to that clinic.
 *  On the common platform (no `scopedClinicId`), TRY/EXIT commands, natural clinic mentions, and lookup_clinic tool results
 *  allow visitors to browse and book across all onboarded clinics while defaulting to the Aura public sample. */
export async function resolveTrial(
  db: Db,
  messages: UIMessage[],
  channel: ClinicChannel,
  defaultBusinessId?: string | null,
  scopedClinicId?: string | null,
) {
  // Individual clinic pages are strictly locked to that clinic — ignore TRY/EXIT and never switch to other clinics.
  if (scopedClinicId) {
    const clinic = await resolveClinicByIdOrCode(db, scopedClinicId);
    if (!clinic || clinic.id === PUBLIC_SAMPLE_BUSINESS_ID) {
      return { notice: null, session: null, history: messages, scoped: true };
    }
    if (!isPilotActive((clinic as { call_settings?: unknown }).call_settings)) {
      return {
        notice:
          "This clinic's AI assistant is currently pending approval and is not active yet.",
        session: null,
        history: messages,
        scoped: true,
      };
    }
    return {
      notice: null,
      session: buildClinicSession(clinic, channel, { scoped: true }),
      history: messages,
      scoped: true,
    };
  }

  const cmd = activeClinicCommand(messages);
  const isCommand = cmd.index === messages.length - 1;
  const after = cmd.index >= 0 ? messages.slice(cmd.index + 1) : messages;
  const aura = (notice: string | null, history = after) => ({
    notice,
    session: null,
    history,
    scoped: false,
  });

  // On shared common channels, a visitor's mentioned clinic (or a clinic resolved via lookup_clinic / request_appointment)
  // brings that clinic's approved facts into context across turns while still allowing switching to another clinic.
  const resolveMarketplaceClinic = async (history: UIMessage[]) => {
    const [mentioned, toolSelected] = await Promise.all([
      resolveMentionedClinicMatch(db, history),
      Promise.resolve(activeToolClinicSelection(history)),
    ]);

    let winner: ClinicMentionMatch | null = null;
    if (mentioned && toolSelected) {
      winner = mentioned.messageIndex >= toolSelected.messageIndex ? mentioned : toolSelected;
    } else {
      winner = mentioned ?? toolSelected;
    }
    if (!winner) return null;
    if (winner.clinicId === PUBLIC_SAMPLE_BUSINESS_ID) return aura(null, history);
    const session = await loadClinicSession(db, winner.clinicId, channel);
    return session ? { notice: null, session, history, scoped: false } : null;
  };

  const adminDefault = async (history: UIMessage[]) => {
    if (defaultBusinessId !== undefined) {
      if (!defaultBusinessId || defaultBusinessId === PUBLIC_SAMPLE_BUSINESS_ID) {
        const marketMatch = await resolveMarketplaceClinic(history);
        return marketMatch ?? aura(null, history);
      }
      const session = await loadClinicSession(db, defaultBusinessId, channel);
      if (!session) throw new Error("The selected WhatsApp business is unavailable");
      return { notice: null, session, history, scoped: false };
    }
    const marketMatch = await resolveMarketplaceClinic(history);
    if (marketMatch) return marketMatch;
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
    return session ? { notice: null, session, history, scoped: false } : aura(null, history);
  };

  // An explicit EXIT or TRY command on the current message always executes immediately.
  if (!cmd.code) {
    if (isCommand && cmd.index >= 0) return aura(EXIT_TEXT);
    return adminDefault(after);
  }
  if (isCommand && cmd.code === PUBLIC_CLINIC_CODE) {
    return aura(PUBLIC_CLINIC_GREETING);
  }

  // If the visitor mentioned or looked up another clinic AFTER an earlier TRY command, switch naturally to that clinic.
  if (!isCommand) {
    const marketOverride = await resolveMarketplaceClinic(after);
    if (marketOverride) return marketOverride;
  }

  if (cmd.code === PUBLIC_CLINIC_CODE) return aura(null);
  const { data } = await db.from("clinics").select("id").eq("test_code", cmd.code).maybeSingle();
  const session =
    data && data.id !== PUBLIC_SAMPLE_BUSINESS_ID
      ? await loadClinicSession(db, data.id, channel)
      : null;
  if (!session) return adminDefault(messages);
  const notice = isCommand
    ? `Hi, you're now chatting with the assistant for ${session.name}. How can I help you today? Send EXIT anytime to return to Mirai.`
    : null;
  return { notice, session, history: after, scoped: false };
}
