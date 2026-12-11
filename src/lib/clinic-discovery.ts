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
  primaryType?: string;
  types?: string[];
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

const BOILERPLATE_EMAIL_DOMAIN_RE =
  /(?:example\.com|sentry\.io|wixpress\.com|wordpress\.org|w3\.org|schema\.org|googleapis\.com|cloudflare\.com|gravatar\.com)$/i;

/** Extracts doctor names, consultation fee, email, and summary hints from public clinic website HTML. */
export function extractPublicWebsiteHints(html: string): {
  doctors: Array<{ name: string; specialty: string; days: string; fee: string }>;
  feeHint: string;
  email: string;
  metaDescription: string;
} {
  const metaMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{20,320})["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']{20,320})["'][^>]+name=["']description["']/i);
  const metaDescription = (metaMatch?.[1] ?? "").replace(/\s+/g, " ").trim();

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

  const feeMatch = text.match(/(?:₹|Rs\.?\s*)(\d{3,4})\b/);
  const feeHint = feeMatch ? `₹${feeMatch[1]}` : "";

  const emailMatches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  const email =
    emailMatches.find((e) => !BOILERPLATE_EMAIL_DOMAIN_RE.test(e.toLowerCase()))?.toLowerCase() ??
    "";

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
    email,
    metaDescription,
  };
}

/** Google Places API (New) Table A types to exclude when searching for independent medical clinics. */
export const EXCLUDED_GOOGLE_PLACE_TYPES = [
  "medical_lab",
  "hospital",
  "general_hospital",
  "pharmacy",
  "drugstore",
  "veterinary_care",
  "spa",
  "massage_spa",
  "massage",
  "beauty_salon",
  "hair_care",
  "hair_salon",
  "wellness_center",
  "yoga_studio",
] as const;

const EXCLUDED_PLACE_TYPES_SET = new Set<string>(EXCLUDED_GOOGLE_PLACE_TYPES);

const NON_CLINIC_TYPE_DISPLAY_RE =
  /\b(diagnostic|pathology|radiology|laboratory|medical\s*lab|imaging|mri\b|x-?ray|blood\s*bank|hospital|pharmacy|drugstore|optical|optician|veterinary|hair|beauty|salon|spa|wellness)\b/i;

const NON_CLINIC_NAME_RE =
  /\b(diagnostic[s]?|pathology|radiology|scan[s]?|scanning|imaging|mri\b|ct\s*scan|ultrasound|sonography|x-?ray|blood\s*bank|blood\s*test|lab(s|oratory|oratories)?|testing\s*cent(re|er)|collection\s*cent(re|er)|sample\s*collection|salon|beauty|parlour|parlor|spa|pharmacy|pharmacies|medical\s*store|chemist|druggist|optical[s]?|optician|eyewear|corporate\s*wellness|hair\s*(science[s]?|studio|transplant|restoration|club|clinic)|slimming|weight\s*loss|veterinary|vet\s*clinic|pet\s*clinic|animal\s*hospital|hospital[s]?|medical\s*college|institute\s*of\s*medical|super\s*special(i)?ty|nursing\s*home|trauma\s*cent(re|er))\b/i;

/** Major Indian diagnostic, hospital, dental, skin, eye, fertility, and clinic chains to skip in favor of independent clinics. */
const LARGE_CHAIN_RE =
  /\b(vijaya\s*diagnostic|medplus|tenet\s*diagnostic|aarthi\s*scans|lal\s*path|thyrocare|metropolis|srl\s*diagnostic|agilus|suburban\s*diagnostic|orange\s*health|redcliffe|healthians|tata\s*1mg|\b1mg\b|pharmeasy|lucid\s*medical|tapadia|krsnaa|ganesh\s*diagnostic|mahajan\s*imaging|nm\s*medical|sl\s*diagnostics|apollo|yashoda|kims\b|care\s*hospital|aig\s*hospital|continental\s*hospital|medicover|rainbow\s*children|fernandez|manipal|fortis|max\s*health|max\s*hospital|narayana\s*health|narayana\s*nethralaya|aster\b|cloudnine|motherhood|medanta|kokilaben|lilavati|hinduja|nanavati|ruby\s*hall|sahyadri|kauvery|miot\b|gleneagles|global\s*hospital|pace\s*hospital|sunshine\s*hospital|star\s*hospital|prathima|tx\s*hospital|citizen\s*hospital|slg\s*hospital|ankura|kamineni|sakra|sparsh|columbia\s*asia|wockhardt|shalby|artemis|paras\s*hospital|hcg\b|clove\s*dental|fms\s*dental|partha\s*dental|sabka\s*dentist|toothsi|makeo|oliva\s*skin|kaya\s*skin|kaya\s*clinic|vlcc\b|dr\.?\s*batra|homeocare|positive\s*homeopathy|star\s*homeopathy|eugenix|richfeel|berkowits|dhi\s*india|advanced\s*hair|vcare|l\.?\s*v\.?\s*prasad|maxi?vision|dr\.?\s*agarwal|cent(re|er)\s*for\s*sight|vasan\s*eye|sankara\s*eye|sankara\s*nethralaya|sharp\s*sight|nova\s*ivf|indira\s*ivf|oasis\s*fertility|f9\s*fertility|hegde\s*fertility|milann|pristyn\s*care|practo\s*care|mfine|portea|nightingales|healthspring|lenskart|cult\.?fit|cure\.?fit|bodycraft|kosmoderma|skin\s*city|ak\s*clinics)\b/i;

const SHARED_WEBSITE_HOSTS = new Set([
  "practo.com",
  "justdial.com",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "google.com",
  "g.page",
  "business.site",
  "linktr.ee",
  "wa.me",
  "whatsapp.com",
  "wixsite.com",
  "wordpress.com",
  "blogspot.com",
  "lybrate.com",
  "eka.care",
  "healthplix.com",
  "youtube.com",
]);

/** Extracts a normalized standalone clinic website hostname, ignoring social/directory aggregators. */
export function normalizeClinicWebsiteHost(url?: string | null): string | null {
  if (!url) return null;
  try {
    const withProto = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const host = new URL(withProto).hostname.toLowerCase().replace(/^www\./, "");
    if (!host || !host.includes(".")) return null;
    for (const shared of SHARED_WEBSITE_HOSTS) {
      if (host === shared || host.endsWith(`.${shared}`)) return null;
    }
    return host;
  } catch {
    return null;
  }
}

/** Strips keyword-stuffed Google Maps title suffixes like "| 14+ Yrs. of Exp." or "-Consult With...". */
export function cleanClinicName(raw: string): string {
  return raw
    .split("|")[0]!
    .replace(/\s*[-–—]\s*(consult with|best\b|top\b).*/i, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,–—-]+$/, "")
    .trim();
}

/** Filters out diagnostic labs, large chains, hospitals, non-clinic noise, and unreachable Google Places results. */
export function isQualifiedClinic(
  place: DiscoveredPlace,
  opts: { minRating?: number; minReviews?: number; maxReviews?: number; requirePhone?: boolean } = {},
): boolean {
  const minRating = opts.minRating ?? 4.0;
  const minReviews = opts.minReviews ?? 15;
  const maxReviews = opts.maxReviews ?? 1500;
  const requirePhone = opts.requirePhone ?? true;
  const rawName = place.displayName?.text?.trim() ?? "";
  if (!rawName) return false;

  if (place.primaryType && EXCLUDED_PLACE_TYPES_SET.has(place.primaryType)) return false;
  if (place.types?.some((t) => EXCLUDED_PLACE_TYPES_SET.has(t))) return false;

  const displayType = place.primaryTypeDisplayName?.text?.trim() ?? "";
  if (displayType && NON_CLINIC_TYPE_DISPLAY_RE.test(displayType)) return false;

  if (NON_CLINIC_NAME_RE.test(rawName)) return false;
  if (LARGE_CHAIN_RE.test(rawName)) return false;
  if (place.websiteUri && LARGE_CHAIN_RE.test(place.websiteUri)) return false;

  if (requirePhone) {
    const phone = place.internationalPhoneNumber || place.nationalPhoneNumber;
    if (!normalizeWhatsAppDigits(phone)) return false;
  }
  if ((place.rating ?? 0) < minRating) return false;
  const reviews = place.userRatingCount ?? 0;
  if (reviews < minReviews || reviews > maxReviews) return false;
  return true;
}

/** Maps a Google Place + optional public website hints into a ready-to-save ClinicInput. */
export function placeToClinicInput(
  place: DiscoveredPlace,
  hints?: {
    doctors: Array<{ name: string; specialty: string; days: string; fee: string }>;
    feeHint: string;
    email?: string | undefined;
    metaDescription?: string | undefined;
  },
  overrides?: { phone?: string | undefined; email?: string | undefined },
): ClinicInput {
  const name = cleanClinicName(place.displayName?.text?.trim() || "Clinic") || "Clinic";
  const specialty = place.primaryTypeDisplayName?.text?.trim() || "Medical Clinic";
  const ratingLine =
    place.rating && place.userRatingCount
      ? `Rated ${place.rating}/5 (${place.userRatingCount} Google reviews).`
      : "";
  const websiteLine = place.websiteUri ? `Website: ${place.websiteUri}` : "";
  const summaryLine = hints?.metaDescription?.trim() || "";
  const notes = [
    `${name} (${specialty}).`,
    summaryLine,
    ratingLine,
    websiteLine,
    "Please confirm consultation fees and doctor availability with the clinic front desk.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    name,
    phone:
      place.internationalPhoneNumber ||
      place.nationalPhoneNumber ||
      overrides?.phone?.trim() ||
      "",
    emergency_phone: "108",
    email: overrides?.email?.trim() || hints?.email?.trim() || "",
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
