import { buildClinicOutreachMessage, normalizeWhatsAppDigits } from "@/lib/clinic-discovery";

export type LeadStage = "new" | "contacted" | "demo_sent" | "pilot_live" | "active" | "paused";

export type LeadStageMeta = {
  id: LeadStage;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
};

export const LEAD_STAGES: readonly LeadStageMeta[] = [
  {
    id: "new",
    label: "New / Prospect",
    shortLabel: "New",
    badgeClass:
      "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700",
    dotClass: "bg-slate-400",
  },
  {
    id: "contacted",
    label: "Contacted",
    shortLabel: "Contacted",
    badgeClass:
      "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800",
    dotClass: "bg-sky-500",
  },
  {
    id: "demo_sent",
    label: "Demo Sent",
    shortLabel: "Demo Sent",
    badgeClass:
      "bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:ring-violet-800",
    dotClass: "bg-violet-500",
  },
  {
    id: "pilot_live",
    label: "Pilot Live",
    shortLabel: "Pilot Live",
    badgeClass:
      "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-800",
    dotClass: "bg-amber-500",
  },
  {
    id: "active",
    label: "Active Client",
    shortLabel: "Active",
    badgeClass:
      "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-800",
    dotClass: "bg-emerald-500",
  },
  {
    id: "paused",
    label: "Paused / Lost",
    shortLabel: "Paused",
    badgeClass:
      "bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:ring-rose-800",
    dotClass: "bg-rose-400",
  },
] as const;

export const LEAD_STAGE_MAP: Record<LeadStage, LeadStageMeta> = Object.fromEntries(
  LEAD_STAGES.map((s) => [s.id, s]),
) as Record<LeadStage, LeadStageMeta>;

export type CrmNote = {
  id: string;
  text: string;
  source: "typed" | "voice";
  created_at: string;
  author?: string;
};

export type ClinicCrmData = {
  stage: LeadStage;
  notes: CrmNote[];
  contact_name?: string | undefined;
  last_contacted_at?: string | null | undefined;
  next_follow_up?: string | null | undefined;
};

export type ProspectiveLead = {
  id: string;
  business_name: string;
  contact_name?: string | undefined;
  phone: string;
  email?: string | undefined;
  address?: string | undefined;
  interest?: string | undefined;
  source: "manual" | "inbound";
  stage: LeadStage;
  notes: CrmNote[];
  last_contacted_at?: string | null | undefined;
  next_follow_up?: string | null | undefined;
  created_at: string;
  updated_at: string;
};

export type AppointmentActivityLevel = "active" | "recent" | "quiet" | "none";

export type ClinicAppointmentStats = {
  clinicId: string;
  total: number;
  last7Days: number;
  last30Days: number;
  confirmed: number;
  lastAppointmentAt: string | null;
  level: AppointmentActivityLevel;
};

export const CRM_PROSPECTS_SETTING_KEY = "crm_prospective_leads";
export const CRM_INBOUND_META_SETTING_KEY = "crm_inbound_lead_meta";

export function isValidLeadStage(value: unknown): value is LeadStage {
  return typeof value === "string" && value in LEAD_STAGE_MAP;
}

function parseNotes(raw: unknown): CrmNote[] {
  if (!Array.isArray(raw)) return [];
  const out: CrmNote[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const text = typeof obj["text"] === "string" ? obj["text"].trim() : "";
    if (!text) continue;
    out.push({
      id: typeof obj["id"] === "string" && obj["id"] ? obj["id"] : crypto.randomUUID(),
      text,
      source: obj["source"] === "voice" ? "voice" : "typed",
      created_at:
        typeof obj["created_at"] === "string" && obj["created_at"]
          ? obj["created_at"]
          : new Date().toISOString(),
      ...(typeof obj["author"] === "string" && obj["author"].trim()
        ? { author: obj["author"].trim() }
        : {}),
    });
  }
  return out.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function readClinicCrm(callSettings: unknown): ClinicCrmData {
  if (!callSettings || typeof callSettings !== "object" || Array.isArray(callSettings)) {
    return { stage: "new", notes: [] };
  }
  const crm = (callSettings as Record<string, unknown>)["crm"];
  if (!crm || typeof crm !== "object" || Array.isArray(crm)) {
    return { stage: "new", notes: [] };
  }
  const obj = crm as Record<string, unknown>;
  return {
    stage: isValidLeadStage(obj["stage"]) ? obj["stage"] : "new",
    notes: parseNotes(obj["notes"]),
    ...(typeof obj["contact_name"] === "string" && obj["contact_name"].trim()
      ? { contact_name: obj["contact_name"].trim() }
      : {}),
    last_contacted_at:
      typeof obj["last_contacted_at"] === "string" ? obj["last_contacted_at"] : null,
    next_follow_up: typeof obj["next_follow_up"] === "string" ? obj["next_follow_up"] : null,
  };
}

export function mergeClinicCrm(callSettings: unknown, crm: ClinicCrmData): Record<string, unknown> {
  const base =
    callSettings && typeof callSettings === "object" && !Array.isArray(callSettings)
      ? (callSettings as Record<string, unknown>)
      : {};
  return {
    ...base,
    crm: {
      stage: crm.stage,
      notes: crm.notes,
      ...(crm.contact_name?.trim() ? { contact_name: crm.contact_name.trim() } : {}),
      last_contacted_at: crm.last_contacted_at ?? null,
      next_follow_up: crm.next_follow_up ?? null,
    },
  };
}

export function parseManualProspects(value: unknown): ProspectiveLead[] {
  if (!Array.isArray(value)) return [];
  const out: ProspectiveLead[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const businessName =
      typeof obj["business_name"] === "string" ? obj["business_name"].trim() : "";
    if (!businessName) continue;
    const createdAt =
      typeof obj["created_at"] === "string" && obj["created_at"]
        ? obj["created_at"]
        : new Date().toISOString();
    out.push({
      id: typeof obj["id"] === "string" && obj["id"] ? obj["id"] : crypto.randomUUID(),
      business_name: businessName,
      ...(typeof obj["contact_name"] === "string" && obj["contact_name"].trim()
        ? { contact_name: obj["contact_name"].trim() }
        : {}),
      phone: typeof obj["phone"] === "string" ? obj["phone"].trim() : "",
      ...(typeof obj["email"] === "string" && obj["email"].trim()
        ? { email: obj["email"].trim() }
        : {}),
      ...(typeof obj["address"] === "string" && obj["address"].trim()
        ? { address: obj["address"].trim() }
        : {}),
      ...(typeof obj["interest"] === "string" && obj["interest"].trim()
        ? { interest: obj["interest"].trim() }
        : {}),
      source: "manual",
      stage: isValidLeadStage(obj["stage"]) ? obj["stage"] : "new",
      notes: parseNotes(obj["notes"]),
      last_contacted_at:
        typeof obj["last_contacted_at"] === "string" ? obj["last_contacted_at"] : null,
      next_follow_up: typeof obj["next_follow_up"] === "string" ? obj["next_follow_up"] : null,
      created_at: createdAt,
      updated_at:
        typeof obj["updated_at"] === "string" && obj["updated_at"] ? obj["updated_at"] : createdAt,
    });
  }
  return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function parseInboundLeadMetaMap(value: unknown): Record<string, ClinicCrmData> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const map: Record<string, ClinicCrmData> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const obj = raw as Record<string, unknown>;
    map[id] = {
      stage: isValidLeadStage(obj["stage"]) ? obj["stage"] : "new",
      notes: parseNotes(obj["notes"]),
      ...(typeof obj["contact_name"] === "string" && obj["contact_name"].trim()
        ? { contact_name: obj["contact_name"].trim() }
        : {}),
      last_contacted_at:
        typeof obj["last_contacted_at"] === "string" ? obj["last_contacted_at"] : null,
      next_follow_up: typeof obj["next_follow_up"] === "string" ? obj["next_follow_up"] : null,
    };
  }
  return map;
}

export function normalizePhoneDigits(phone: string | null | undefined): string {
  return normalizeWhatsAppDigits(phone ?? undefined) ?? "";
}

export function buildProspectIntroMessage(businessName: string): string {
  return [
    `Hi ${businessName} team,`,
    "",
    `I'm building 24/7 AI appointment assistants for clinics that work across WhatsApp, website chat, phone, and AI assistants (ChatGPT & Gemini) — so patients can check timings/fees and request appointments anytime.`,
    "",
    `Live sample demo: https://conversationalaistudio.online/web-agent`,
    "",
    "Every appointment request goes to a simple staff portal so your team stays in full control and confirms every slot.",
    "",
    `Would you like me to set up a free preview for *${businessName}* and run a free 1-month pilot?`,
    "",
    "Warm regards,",
    "Jayaraju Gorle",
    "Ex-Apollo Healthcare | Conversational AI Studio",
  ].join("\n");
}

export function buildWhatsAppReachUrl(
  phone: string | null | undefined,
  businessName: string,
  options?: { shortCode?: string | undefined; customMessage?: string | undefined },
): string | null {
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 7) return null;
  if (options?.customMessage) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(options.customMessage)}`;
  }
  const code = options?.shortCode?.trim();
  if (code) {
    return buildClinicOutreachMessage({
      clinicName: businessName,
      shortCode: code,
    }).outreachHref(phone ?? undefined);
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(buildProspectIntroMessage(businessName))}`;
}

export function buildCallHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.trim().replace(/[^\d+]/g, "");
  if (cleaned.replace(/\D/g, "").length < 7) return null;
  return `tel:${cleaned}`;
}

export function classifyAppointmentActivity(
  stats: Pick<ClinicAppointmentStats, "total" | "last7Days" | "last30Days">,
): AppointmentActivityLevel {
  if (stats.last7Days >= 1 || stats.last30Days >= 3) return "active";
  if (stats.last30Days >= 1) return "recent";
  if (stats.total >= 1) return "quiet";
  return "none";
}

export function aggregateClinicAppointments(
  rows: Array<{ clinic_id: string; created_at: string; status: string }>,
  nowMs = Date.now(),
): Record<string, ClinicAppointmentStats> {
  const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = nowMs - 30 * 24 * 60 * 60 * 1000;
  const acc: Record<string, ClinicAppointmentStats> = {};

  for (const row of rows) {
    const id = row.clinic_id;
    let entry = acc[id];
    if (!entry) {
      entry = {
        clinicId: id,
        total: 0,
        last7Days: 0,
        last30Days: 0,
        confirmed: 0,
        lastAppointmentAt: null,
        level: "none",
      };
      acc[id] = entry;
    }
    entry.total += 1;
    if (row.status === "confirmed") entry.confirmed += 1;
    const ts = Date.parse(row.created_at);
    if (!Number.isNaN(ts)) {
      if (ts >= sevenDaysAgo) entry.last7Days += 1;
      if (ts >= thirtyDaysAgo) entry.last30Days += 1;
      if (!entry.lastAppointmentAt || row.created_at > entry.lastAppointmentAt) {
        entry.lastAppointmentAt = row.created_at;
      }
    }
  }

  for (const entry of Object.values(acc)) {
    entry.level = classifyAppointmentActivity(entry);
  }

  return acc;
}

export type ParsedTrackerEntry = {
  business_name: string;
  contact_name?: string | undefined;
  phone: string;
  stage: LeadStage;
  noteText: string;
  last_contacted_at: string | null;
  next_follow_up: string | null;
  isDoNotCall: boolean;
};

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function stripMarkdown(s: string): string {
  return s.replace(/\*\*/g, "").replace(/__/g, "").trim();
}

function parseTrackerDateIso(
  rawDate: string,
  referenceYear = new Date().getFullYear(),
): string | null {
  const clean = stripMarkdown(rawDate);
  const match = clean.match(/^(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?$/);
  if (!match) return null;
  const day = Number(match[1]);
  const monthKey = (match[2] ?? "").slice(0, 3).toLowerCase();
  const month = MONTH_MAP[monthKey];
  if (month === undefined || day < 1 || day > 31) return null;
  const year = match[3] ? Number(match[3]) : referenceYear;
  const iso = new Date(Date.UTC(year, month, day, 12, 0, 0)).toISOString();
  return iso;
}

function inferFollowUpDate(
  nextStep: string,
  outcome: string,
  referenceYear = new Date().getFullYear(),
): string | null {
  const combined = `${outcome} ${nextStep}`.toLowerCase();
  if (/follow\s*up\s+in\s+dec|call\s+after\s+a\s+month/i.test(combined)) {
    return `${referenceYear}-12-18`;
  }
  return null;
}

export function inferStageFromCallOutcome(
  outcome: string,
  nextStep: string,
): {
  stage: LeadStage;
  isDoNotCall: boolean;
} {
  const combined = `${outcome} ${nextStep}`.toLowerCase();
  if (/do not call|❌|remove\b/.test(combined)) {
    return { stage: "paused", isDoNotCall: true };
  }
  if (/pilot\s+live/.test(combined)) {
    return { stage: "pilot_live", isDoNotCall: false };
  }
  if (/demo\s+done|demo\s+sent/.test(combined)) {
    return { stage: "demo_sent", isDoNotCall: false };
  }
  return { stage: "contacted", isDoNotCall: false };
}

/**
 * Parses pipe-separated (`|`) or tab-separated call tracker tables:
 * Date | Clinic / Contact | Phone Number | Call Time | Outcome / Notes | Next Step
 */
export function parseCallTrackerText(
  raw: string,
  referenceYear = new Date().getFullYear(),
): ParsedTrackerEntry[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedTrackerEntry[] = [];

  for (const line of lines) {
    if (!line.includes("|") && !line.includes("\t")) continue;
    const delimiter = line.includes("|") ? "|" : "\t";
    const cols = line
      .split(delimiter)
      .map((c) => stripMarkdown(c))
      .filter((_, idx, arr) => {
        // Trim leading/trailing empty cells from markdown tables like `| a | b |`
        if (idx === 0 && arr[0] === "") return false;
        if (idx === arr.length - 1 && arr[arr.length - 1] === "") return false;
        return true;
      });

    if (cols.length < 3) continue;
    // Skip header or separator rows
    const firstLower = (cols[0] ?? "").toLowerCase();
    if (firstLower === "date" || /^[-:\s]+$/.test(cols[0] ?? "")) continue;

    const [
      dateCol = "",
      clinicContactCol = "",
      phoneCol = "",
      callTimeCol = "",
      outcomeCol = "",
      nextStepCol = "",
    ] = cols;
    if (!clinicContactCol) continue;

    // Split "Clinic Name - Dr. Contact" when a dash separates clinic and contact person
    let businessName = clinicContactCol;
    let contactName: string | undefined;
    const dashMatch = clinicContactCol.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (dashMatch && dashMatch[1] && dashMatch[2]) {
      businessName = dashMatch[1].trim();
      contactName = dashMatch[2].trim();
    }

    const { stage, isDoNotCall } = inferStageFromCallOutcome(outcomeCol, nextStepCol);
    const lastContactedAt = parseTrackerDateIso(dateCol, referenceYear);
    const nextFollowUp = inferFollowUpDate(nextStepCol, outcomeCol, referenceYear);

    const noteParts = [
      dateCol ? `Call (${dateCol}${callTimeCol ? `, ${callTimeCol}` : ""}):` : null,
      outcomeCol || null,
      nextStepCol ? `Next step: ${nextStepCol}` : null,
    ].filter(Boolean);

    results.push({
      business_name: businessName,
      ...(contactName ? { contact_name: contactName } : {}),
      phone: phoneCol,
      stage,
      noteText: noteParts.join(" "),
      last_contacted_at: lastContactedAt,
      next_follow_up: nextFollowUp,
      isDoNotCall,
    });
  }

  return results;
}

export type PhoneLookupRecord = {
  kind: "clinic" | "manual_prospect" | "inbound_lead";
  id: string;
  businessName: string;
  contactName?: string | undefined;
  phone: string;
  shortCode?: string | undefined;
  stage: LeadStage;
  notes: CrmNote[];
  lastContactedAt?: string | null | undefined;
  nextFollowUp?: string | null | undefined;
};

export type PhoneLookupMatch = PhoneLookupRecord & {
  wasContacted: boolean;
  isDoNotCall: boolean;
};

export function phoneComparisonKey(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 7) return "";
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function findPhoneMatches(
  inputPhone: string,
  records: PhoneLookupRecord[],
): PhoneLookupMatch[] {
  const key = phoneComparisonKey(inputPhone);
  if (!key) return [];

  const matches: PhoneLookupMatch[] = [];
  for (const rec of records) {
    const recKey = phoneComparisonKey(rec.phone);
    if (!recKey) continue;
    if (recKey === key || (key.length >= 7 && recKey.endsWith(key))) {
      const notesText = rec.notes
        .map((n) => n.text)
        .join(" ")
        .toLowerCase();
      const isDoNotCall = rec.stage === "paused" || /do not call|not interested|❌/.test(notesText);
      const wasContacted =
        Boolean(rec.lastContactedAt) || rec.stage !== "new" || rec.notes.length > 0;
      matches.push({
        ...rec,
        wasContacted,
        isDoNotCall,
      });
    }
  }
  return matches;
}
