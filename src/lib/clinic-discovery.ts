import { DAYS, type ClinicInput, type DayHours } from "@/lib/clinic";
import { buildClinicSlug } from "@/lib/ai-booking";

export interface PlacesOpeningPeriod {
  open?: { day?: number; hour?: number; minute?: number };
  close?: { day?: number; hour?: number; minute?: number };
}

export interface DiscoveredPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  primaryTypeDisplayName?: { text?: string };
  regularOpeningHours?: { periods?: PlacesOpeningPeriod[] };
}

// Google Places API (New): 0 = Sunday, 1 = Monday ... 6 = Saturday
const GOOGLE_DAY_TO_NAME: Record<number, (typeof DAYS)[number]> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

function pad2(n: number): string {
  return String(Math.max(0, Math.min(23, n))).padStart(2, "0");
}

function padMin(n: number): string {
  return String(Math.max(0, Math.min(59, n))).padStart(2, "0");
}

/** Converts Google Places API (New) opening periods into ClinicInput.hours (Monday..Sunday). */
export function convertPlacesHours(periods?: PlacesOpeningPeriod[]): DayHours[] {
  const byDay = new Map<(typeof DAYS)[number], Array<{ from: string; to: string }>>();
  for (const day of DAYS) byDay.set(day, []);

  for (const p of periods ?? []) {
    const openDay = p.open?.day;
    if (openDay === undefined) continue;
    const dayName = GOOGLE_DAY_TO_NAME[openDay];
    if (!dayName) continue;
    const from = `${pad2(p.open?.hour ?? 9)}:${padMin(p.open?.minute ?? 0)}`;
    const to = p.close
      ? `${pad2(p.close.hour ?? 20)}:${padMin(p.close.minute ?? 0)}`
      : "23:59";
    byDay.get(dayName)!.push({ from, to });
  }

  const hasAny = [...byDay.values()].some((slots) => slots.length > 0);
  if (!hasAny) {
    return DAYS.map((day) => ({
      day,
      open: day !== "Sunday",
      slots: day !== "Sunday" ? [{ from: "10:00", to: "19:00" }] : [],
    }));
  }

  return DAYS.map((day) => {
    const slots = byDay.get(day) ?? [];
    return { day, open: slots.length > 0, slots };
  });
}

const CODE_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "clinic",
  "clinics",
  "hospital",
  "hospitals",
  "dental",
  "health",
  "care",
  "medical",
  "centre",
  "center",
  "dr",
  "doctor",
  "multispeciality",
  "multispecialty",
  "hyderabad",
  "kondapur",
]);

/** Generates a clean, unique uppercase short code (4-10 chars) for TRY <CODE>. */
export function generateClinicShortCode(name: string, existingCodes: Set<string>): string {
  const tokens = name
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const distinctive = tokens.filter((t) => !CODE_STOPWORDS.has(t));
  const raw = (distinctive.slice(0, 2).join("") || tokens.slice(0, 2).join("") || "CLINIC")
    .toUpperCase()
    .slice(0, 10);
  const base = raw.length >= 4 ? raw : `${raw}CARE`.slice(0, 8);

  if (!existingCodes.has(base)) return base;
  for (let i = 2; i < 99; i++) {
    const candidate = `${base.slice(0, 8)}${i}`;
    if (!existingCodes.has(candidate)) return candidate;
  }
  return `${base.slice(0, 6)}${Date.now().toString().slice(-3)}`;
}

/** Normalizes an Indian or international phone string to digits only for wa.me links. */
export function normalizeWhatsAppDigits(phone?: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
  if (/^[6-9]\d{9}$/.test(digits)) digits = `91${digits}`;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/** Extracts doctor names and consultation fee hints from public clinic website text. */
export function extractPublicWebsiteHints(html: string): {
  doctors: Array<{ name: string; specialty: string; days: string; fee: string }>;
  feeHint: string;
} {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

  const feeMatch = text.match(/(?:₹|Rs\.?\s*)(\d{3,4})\b/);
  const feeHint = feeMatch ? `₹${feeMatch[1]}` : "";

  const docMatches = text.match(/\bDr\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g) ?? [];
  const uniqueNames = [...new Set(docMatches.map((d) => d.replace(/\s+/g, " ").trim()))].slice(
    0,
    5,
  );

  return {
    doctors: uniqueNames.map((name) => ({
      name,
      specialty: "",
      days: "",
      fee: feeHint,
    })),
    feeHint,
  };
}

const NOISE_NAME_RE = /\b(salon|beauty|parlour|parlor|spa|pharmacy|medical store|chemist|corporate wellness)\b/i;

/** Strips keyword-stuffed Google Maps title suffixes like "| 14+ Yrs. of Exp." or "-Consult With...". */
export function cleanClinicName(raw: string): string {
  return raw
    .split("|")[0]!
    .replace(/\s*[-–—]\s*(consult with|best\b|top\b).*/i, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,–—-]+$/, "")
    .trim();
}

/** Filters out low-quality, non-clinic, or unreachable Google Places results. */
export function isQualifiedClinic(
  place: DiscoveredPlace,
  opts: { minRating?: number; minReviews?: number; requirePhone?: boolean } = {},
): boolean {
  const minRating = opts.minRating ?? 4.0;
  const minReviews = opts.minReviews ?? 15;
  const requirePhone = opts.requirePhone ?? true;
  const rawName = place.displayName?.text?.trim() ?? "";
  if (!rawName || NOISE_NAME_RE.test(rawName)) return false;
  if (requirePhone) {
    const phone = place.internationalPhoneNumber || place.nationalPhoneNumber;
    if (!normalizeWhatsAppDigits(phone)) return false;
  }
  if ((place.rating ?? 0) < minRating) return false;
  if ((place.userRatingCount ?? 0) < minReviews) return false;
  return true;
}

/** Maps a Google Place + optional public website hints into a ready-to-save ClinicInput. */
export function placeToClinicInput(
  place: DiscoveredPlace,
  hints?: { doctors: Array<{ name: string; specialty: string; days: string; fee: string }>; feeHint: string },
): ClinicInput {
  const name = cleanClinicName(place.displayName?.text?.trim() || "Clinic") || "Clinic";
  const specialty = place.primaryTypeDisplayName?.text?.trim() || "Medical Clinic";
  const ratingLine =
    place.rating && place.userRatingCount
      ? `Rated ${place.rating}/5 (${place.userRatingCount} Google reviews).`
      : "";
  const websiteLine = place.websiteUri ? `Website: ${place.websiteUri}` : "";
  const notes = [
    `${name} (${specialty}).`,
    ratingLine,
    websiteLine,
    "Please confirm consultation fees and doctor availability with the clinic front desk.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    name,
    phone: place.internationalPhoneNumber || place.nationalPhoneNumber || "",
    emergency_phone: "108",
    email: "",
    address: place.formattedAddress || "",
    map_url: place.googleMapsUri || "",
    hours: convertPlacesHours(place.regularOpeningHours?.periods),
    doctors: hints?.doctors ?? [],
    insurance: "",
    notes,
  };
}

/** Builds a personalized, human-ready WhatsApp outreach link for a clinic owner. */
export function buildClinicOutreachMessage(params: {
  clinicName: string;
  shortCode: string;
  siteOrigin?: string;
}): { bookingUrl: string; waDemoUrl: string; message: string; outreachHref: (clinicPhone?: string) => string | null } {
  const origin = (params.siteOrigin ?? "https://conversationalaistudio.online").replace(/\/+$/, "");
  const slug = buildClinicSlug(params.clinicName, params.shortCode);
  const bookingUrl = `${origin}/c/${encodeURIComponent(slug)}`;
  const waDemoUrl = `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${params.shortCode}`)}`;

  const message = [
    `Hi ${params.clinicName} team,`,
    "",
    `I've set up a free 24/7 AI appointment assistant preview for *${params.clinicName}* using your public Google Maps timings & details — works across WhatsApp, website chat, phone, and AI assistants (ChatGPT & Gemini).`,
    "",
    `Your live 24/7 booking page: ${bookingUrl}`,
    `Test on WhatsApp: ${waDemoUrl}`,
    "",
    "Every appointment request goes to a simple staff portal so your team stays in full control and confirms every slot.",
    "",
    "Would you like me to hand over admin access so you can edit timings/fees and run a free 1-month pilot?",
    "",
    "Warm regards,",
    "Jayaraju Gorle",
    "Ex-Apollo Healthcare | Conversational AI Studio",
  ].join("\n");

  return {
    bookingUrl,
    waDemoUrl,
    message,
    outreachHref: (clinicPhone?: string) => {
      const digits = normalizeWhatsAppDigits(clinicPhone);
      if (!digits) return null;
      return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    },
  };
}
