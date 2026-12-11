import type { ClinicInput } from "@/lib/clinic";
import { parseClinicNotes } from "@/lib/clinic-form-helpers";

export const AUTO_DISCOVERY_PLACEHOLDER_RE =
  /Please confirm consultation fees and doctor availability with the clinic front desk/i;

export interface ParsedClinicAddress {
  area: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  locationTag: string | null;
}

const KNOWN_CITIES: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\bhyderabad\b/i, canonical: "Hyderabad" },
  { pattern: /\bsecunderabad\b/i, canonical: "Secunderabad" },
  { pattern: /\bbengaluru\b|\bbangalore\b/i, canonical: "Bengaluru" },
  { pattern: /\bmumbai\b|\bbombay\b/i, canonical: "Mumbai" },
  { pattern: /\bpune\b/i, canonical: "Pune" },
  { pattern: /\bchennai\b|\bmadras\b/i, canonical: "Chennai" },
  { pattern: /\bnew delhi\b|\bdelhi\b/i, canonical: "Delhi" },
  { pattern: /\bgurugram\b|\bgurgaon\b/i, canonical: "Gurugram" },
  { pattern: /\bnoida\b/i, canonical: "Noida" },
  { pattern: /\bkolkata\b|\bcalcutta\b/i, canonical: "Kolkata" },
  { pattern: /\bahmedabad\b/i, canonical: "Ahmedabad" },
  { pattern: /\bkochi\b|\bcochin\b/i, canonical: "Kochi" },
  { pattern: /\bvisakhapatnam\b|\bvizag\b/i, canonical: "Visakhapatnam" },
  { pattern: /\bvijayawada\b/i, canonical: "Vijayawada" },
  { pattern: /\bjaipur\b/i, canonical: "Jaipur" },
  { pattern: /\bchandigarh\b/i, canonical: "Chandigarh" },
];

const KNOWN_REGIONS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\btelangana\b/i, canonical: "Telangana" },
  { pattern: /\bkarnataka\b/i, canonical: "Karnataka" },
  { pattern: /\bmaharashtra\b/i, canonical: "Maharashtra" },
  { pattern: /\btamil\s*nadu\b/i, canonical: "Tamil Nadu" },
  { pattern: /\bandhra\s*pradesh\b/i, canonical: "Andhra Pradesh" },
  { pattern: /\bkerala\b/i, canonical: "Kerala" },
  { pattern: /\bgujarat\b/i, canonical: "Gujarat" },
  { pattern: /\bwest\s*bengal\b/i, canonical: "West Bengal" },
  { pattern: /\buttar\s*pradesh\b/i, canonical: "Uttar Pradesh" },
  { pattern: /\brajasthan\b/i, canonical: "Rajasthan" },
  { pattern: /\bharyana\b/i, canonical: "Haryana" },
  { pattern: /\bmadhya\s*pradesh\b/i, canonical: "Madhya Pradesh" },
  { pattern: /\bpunjab\b/i, canonical: "Punjab" },
];

const KNOWN_AREAS = [
  "Kondapur",
  "Gachibowli",
  "Madhapur",
  "Jubilee Hills",
  "Banjara Hills",
  "Hitech City",
  "HITEC City",
  "Kukatpally",
  "Miyapur",
  "Manikonda",
  "Begumpet",
  "Somajiguda",
  "Ameerpet",
  "Kothapet",
  "Dilsukhnagar",
  "LB Nagar",
  "Nallagandla",
  "Chandanagar",
  "Indiranagar",
  "Koramangala",
  "Whitefield",
  "HSR Layout",
  "Jayanagar",
  "JP Nagar",
  "Marathahalli",
  "Bandra",
  "Andheri",
  "Powai",
  "Kothrud",
  "Viman Nagar",
  "Adyar",
  "Anna Nagar",
  "T. Nagar",
  "Velachery",
  "Saket",
  "Hauz Khas",
] as const;

const SPECIALTY_RULES: Array<{
  specialty: string;
  detectRe: RegExp;
  inNameRe: RegExp;
}> = [
  {
    specialty: "Dentistry",
    detectRe: /\b(?:dental|dentist|orthodont|endodont|implantolog|prosthodont|periodont|tooth|teeth|smiles)\b/i,
    inNameRe: /\b(?:dental|dentist|orthodont|tooth|teeth|smiles)\b/i,
  },
  {
    specialty: "Orthopedic & Spine",
    detectRe: /\b(?:orthoped|orthopaed|ortho\b|spine|joint\s*replacement)\b/i,
    inNameRe: /\b(?:orthoped|orthopaed|ortho|spine)\b/i,
  },
  {
    specialty: "ENT",
    detectRe: /\b(?:ent\b|ear[,\s]+nose|otolaryngol)\b/i,
    inNameRe: /\bent\b/i,
  },
  {
    specialty: "Dermatology",
    detectRe: /\b(?:dermatolog|skin\s*(?:clinic|care|specialist)|cosmetolog|tricholog)\b/i,
    inNameRe: /\b(?:dermatolog|skin|cosmetolog)\b/i,
  },
  {
    specialty: "Pediatrics",
    detectRe: /\b(?:pediatric|paediatric|child\s*health|children'?s?\s*(?:clinic|hospital))\b/i,
    inNameRe: /\b(?:pediatric|paediatric|child|children)\b/i,
  },
  {
    specialty: "Gynecology & Obstetrics",
    detectRe: /\b(?:gynecolog|gynaecolog|obstetric|maternity|fertility|ivf)\b/i,
    inNameRe: /\b(?:gynecolog|gynaecolog|maternity|fertility|ivf)\b/i,
  },
  {
    specialty: "Cardiology",
    detectRe: /\b(?:cardiolog|heart\s*(?:clinic|care|hospital|institute))\b/i,
    inNameRe: /\b(?:cardiolog|heart)\b/i,
  },
  {
    specialty: "Ophthalmology",
    detectRe: /\b(?:ophthalmolog|eye\s*(?:clinic|hospital|care|centre|center)|lasik|retina)\b/i,
    inNameRe: /\b(?:ophthalmolog|eye|retina)\b/i,
  },
  {
    specialty: "Physiotherapy",
    detectRe: /\b(?:physiotherap|rehab(?:ilitation)?)\b/i,
    inNameRe: /\b(?:physiotherap|physio|rehab)\b/i,
  },
  {
    specialty: "Homeopathy",
    detectRe: /\bhomeopath/i,
    inNameRe: /\bhomeopath/i,
  },
  {
    specialty: "Ayurveda",
    detectRe: /\bayurved/i,
    inNameRe: /\bayurved/i,
  },
  {
    specialty: "Neurology",
    detectRe: /\b(?:neurolog|neurosurg)\b/i,
    inNameRe: /\b(?:neurolog|neurosurg|neuro)\b/i,
  },
  {
    specialty: "Gastroenterology",
    detectRe: /\bgastroenterolog|\bgastro\b/i,
    inNameRe: /\bgastro/i,
  },
  {
    specialty: "Urology",
    detectRe: /\burolog/i,
    inNameRe: /\burolog/i,
  },
  {
    specialty: "General Medicine",
    detectRe: /\b(?:family\s*medicine|general\s*physician|internal\s*medicine)\b/i,
    inNameRe: /\b(?:family\s*medicine|general\s*physician)\b/i,
  },
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseClinicAddressParts(address = ""): ParsedClinicAddress {
  const clean = address.trim();
  if (!clean) {
    return { area: null, city: null, region: null, postalCode: null, locationTag: null };
  }

  const postalMatch = clean.match(/\b([1-9]\d{5})\b/);
  const postalCode = postalMatch?.[1] ?? null;

  const regionMatch = KNOWN_REGIONS.find((r) => r.pattern.test(clean));
  const region = regionMatch ? regionMatch.canonical : null;

  const cityMatch = KNOWN_CITIES.find((c) => c.pattern.test(clean));
  const city = cityMatch ? cityMatch.canonical : null;

  let area: string | null = null;
  for (const candidate of KNOWN_AREAS) {
    if (new RegExp(`\\b${escapeRegExp(candidate)}\\b`, "i").test(clean)) {
      area = candidate;
      break;
    }
  }

  if (!area && city) {
    const segments = clean
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cityIdx = segments.findIndex((s) =>
      new RegExp(`\\b${escapeRegExp(city)}\\b`, "i").test(s),
    );
    if (cityIdx > 0) {
      const prev = segments[cityIdx - 1]!;
      if (
        prev.length >= 3 &&
        prev.length <= 35 &&
        !/\d/.test(prev) &&
        !/\b(road|rd|street|st|lane|floor|plot|survey|sy|colony|phase|block|opp|near)\b/i.test(prev)
      ) {
        area = prev;
      }
    }
  }

  const locationParts = [
    area,
    city && (!area || area.toLowerCase() !== city.toLowerCase()) ? city : null,
  ].filter(Boolean) as string[];

  return {
    area,
    city,
    region,
    postalCode,
    locationTag: locationParts.length > 0 ? locationParts.join(", ") : null,
  };
}

export function extractClinicExternalWebsite(notes = ""): string | null {
  const matches = notes.match(/https?:\/\/[^\s)<>"']+/gi) ?? [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;:!?)'"]+$/, "");
    try {
      const url = new URL(clean);
      const host = url.hostname.toLowerCase();
      if (host !== "conversationalaistudio.online" && !host.endsWith(".conversationalaistudio.online")) {
        return clean;
      }
    } catch {
      // ignore malformed URL
    }
  }
  return null;
}

export function extractClinicPrimarySpecialty(
  clinic: Pick<Partial<ClinicInput>, "name" | "notes" | "doctors">,
): string | null {
  const doctors = clinic.doctors ?? [];
  for (const doc of doctors) {
    const spec = (doc.specialty ?? "").trim();
    if (
      spec &&
      !/^(?:general|doctor|medical\s*clinic|clinic|hospital|physician)$/i.test(spec)
    ) {
      return spec;
    }
  }

  const haystack = `${clinic.name ?? ""} ${clinic.notes ?? ""}`;
  for (const rule of SPECIALTY_RULES) {
    if (rule.detectRe.test(haystack)) {
      return rule.specialty;
    }
  }

  return null;
}

function specialtyAlreadyInName(name: string, specialty: string): boolean {
  const lowerName = name.toLowerCase();
  if (lowerName.includes(specialty.toLowerCase())) return true;
  const rule = SPECIALTY_RULES.find((r) => r.specialty === specialty);
  return rule ? rule.inNameRe.test(name) : false;
}

export function isClinicIndexable(params: {
  claimStatus?: "unclaimed" | "pending" | "claimed";
  callSettings?: unknown;
  doctors?: ClinicInput["doctors"];
  notes?: string;
}): boolean {
  if (params.claimStatus === "claimed") return true;

  const notes = (params.notes ?? "").trim();
  const doctors = params.doctors ?? [];
  const cs =
    params.callSettings && typeof params.callSettings === "object" && !Array.isArray(params.callSettings)
      ? (params.callSettings as Record<string, unknown>)
      : null;

  const isAutoDiscovered =
    (typeof cs?.["google_place_id"] === "string" && cs["google_place_id"].trim().length > 0) ||
    cs?.["source"] === "auto_discovery" ||
    AUTO_DISCOVERY_PLACEHOLDER_RE.test(notes);

  // Manually onboarded clinics without auto-discovery stubs remain indexable.
  if (!isAutoDiscovered) return true;

  const namedDoctors = doctors.filter((d) => d.name.trim().length > 0);
  const hasRichDoctor =
    namedDoctors.some((d) => d.specialty.trim().length > 0 || d.fee.trim().length > 0) ||
    namedDoctors.length >= 2;
  if (hasRichDoctor) return true;

  const { overview, faqs } = parseClinicNotes(notes);
  if (faqs.length > 0) return true;

  const cleanedOverview = overview
    .replace(AUTO_DISCOVERY_PLACEHOLDER_RE, "")
    .replace(/Rated\s+\d(?:\.\d)?\/5\s*\([^)]*Google reviews\)\.?/gi, "")
    .replace(/Website:\s*https?:\/\/\S+/gi, "")
    .replace(/^[^.()]{2,80}\([^)]{2,40}\)\.?/i, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleanedOverview.length >= 60;
}

export function buildClinicSeoMeta(clinic: Partial<ClinicInput> & { name: string }): {
  title: string;
  h1: string;
  description: string;
} {
  const clinicName = clinic.name.trim();
  const specialty = extractClinicPrimarySpecialty(clinic);
  const addr = parseClinicAddressParts(clinic.address ?? "");

  const missingSpecialty =
    specialty && !specialtyAlreadyInName(clinicName, specialty) ? specialty : null;
  const missingArea =
    addr.area && !clinicName.toLowerCase().includes(addr.area.toLowerCase()) ? addr.area : null;
  const missingCity =
    addr.city &&
    !clinicName.toLowerCase().includes(addr.city.toLowerCase()) &&
    (!missingArea || missingArea.toLowerCase() !== addr.city.toLowerCase())
      ? addr.city
      : null;

  const missingLocation = [missingArea, missingCity].filter(Boolean).join(", ");

  const fullQualifier = [missingSpecialty, missingArea, missingCity].filter(Boolean).join(", ");
  let title = `${clinicName}${fullQualifier ? ` (${fullQualifier})` : ""} — Timings, Fees & 24/7 Booking`;
  if (title.length > 85) {
    title = `${clinicName}${fullQualifier ? ` (${fullQualifier})` : ""} — 24/7 Booking`;
  }
  if (title.length > 85) {
    const compactQualifier = [missingSpecialty, missingCity].filter(Boolean).join(", ");
    title = `${clinicName}${compactQualifier ? ` (${compactQualifier})` : ""} — 24/7 Booking`;
  }

  const h1 = `${clinicName}${missingLocation ? ` (${missingLocation})` : ""} — 24/7 appointment assistance.`;

  const { overview } = parseClinicNotes(clinic.notes ?? "");
  const cleanOverview = overview
    .replace(AUTO_DISCOVERY_PLACEHOLDER_RE, "")
    .replace(/Website:\s*https?:\/\/\S+/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const doctorPart =
    clinic.doctors && clinic.doctors.length > 0
      ? `Doctors: ${clinic.doctors
          .slice(0, 2)
          .map((d) => (d.fee ? `${d.name} (${d.fee})` : d.name))
          .join(", ")}. `
      : "";

  const locationContext = addr.locationTag ? ` in ${addr.locationTag}` : "";
  const specialtyContext = specialty ? `${specialty} ` : "";
  const fallbackDesc = `Book appointments online 24/7 at ${clinicName}${locationContext}. Check ${specialtyContext}doctor timings, fees & FAQs via web chat, WhatsApp, or phone.`;

  const rawDesc =
    cleanOverview && cleanOverview.length >= 45
      ? `${cleanOverview} ${doctorPart}Book 24/7 via web chat, WhatsApp, or phone.`
      : `${doctorPart}${fallbackDesc}`;

  const normalizedDesc = rawDesc.replace(/\s+/g, " ").trim();
  const description =
    normalizedDesc.length <= 158
      ? normalizedDesc
      : `${normalizedDesc.slice(0, 155).replace(/\s+\S*$/, "")}…`;

  return { title, h1, description };
}
