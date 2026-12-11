export const CLINIC_DISCOVERY_STATE_KEY = "clinic_discovery_state";

export type DiscoveryHub = {
  label: string;
  lat: number;
  lng: number;
};

export const DEFAULT_DISCOVERY_HUBS: DiscoveryHub[] = [
  { label: "Kondapur, Hyderabad", lat: 17.46, lng: 78.36 },
  { label: "Gachibowli, Hyderabad", lat: 17.4401, lng: 78.3489 },
  { label: "Madhapur, Hyderabad", lat: 17.4483, lng: 78.3915 },
  { label: "Jubilee Hills, Hyderabad", lat: 17.4326, lng: 78.4071 },
  { label: "Banjara Hills, Hyderabad", lat: 17.4156, lng: 78.4347 },
  { label: "Kukatpally, Hyderabad", lat: 17.4849, lng: 78.4138 },
  { label: "Secunderabad, Hyderabad", lat: 17.4399, lng: 78.4983 },
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru", lat: 12.9352, lng: 77.6245 },
  { label: "Andheri West, Mumbai", lat: 19.1364, lng: 72.8296 },
  { label: "Baner, Pune", lat: 18.559, lng: 73.7868 },
  { label: "Adyar, Chennai", lat: 13.0012, lng: 80.2565 },
  { label: "South Delhi, Delhi NCR", lat: 28.5245, lng: 77.2066 },
];

export const DEFAULT_DISCOVERY_RADII_KM = [2, 5, 10, 15];

export const DEFAULT_DISCOVERY_TYPES = [
  "dentist",
  "dental_clinic",
  "medical_clinic",
  "doctor",
  "physiotherapist",
];

export const DEFAULT_DAILY_DISCOVERY_LIMIT = 10;

export type DiscoveryRunClinicItem = {
  id: string;
  name: string;
  shortCode: string;
  bookingUrl: string;
  hub: string;
  radiusKm: number;
};

export type DiscoveryRunSummary = {
  ranAt: string;
  addedCount: number;
  skippedCount: number;
  dryRun: boolean;
  hubLabel: string;
  radiusKm: number;
  indexNowOk?: boolean;
  addedClinics: DiscoveryRunClinicItem[];
  error?: string | null;
};

export type ClinicDiscoveryState = {
  enabled: boolean;
  dailyLimit: number;
  minRating: number;
  minReviews: number;
  hubs: DiscoveryHub[];
  radiiKm: number[];
  includedTypes: string[];
  currentHubIndex: number;
  currentRadiusIndex: number;
  seenPlaceIds: string[];
  totalAddedAllTime: number;
  lastRunAt: string | null;
  lastRunSummary: DiscoveryRunSummary | null;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function parseHubs(raw: unknown): DiscoveryHub[] {
  if (!Array.isArray(raw)) return DEFAULT_DISCOVERY_HUBS;
  const parsed = raw
    .filter(isRecord)
    .map((h) => ({
      label: typeof h["label"] === "string" ? h["label"].trim() : "",
      lat: Number(h["lat"]),
      lng: Number(h["lng"]),
    }))
    .filter((h) => h.label && Number.isFinite(h.lat) && Number.isFinite(h.lng));
  return parsed.length ? parsed : DEFAULT_DISCOVERY_HUBS;
}

function parseRadii(raw: unknown): number[] {
  if (!Array.isArray(raw)) return DEFAULT_DISCOVERY_RADII_KM;
  const parsed = raw
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v >= 1 && v <= 50);
  return parsed.length ? parsed : DEFAULT_DISCOVERY_RADII_KM;
}

function parseTypes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_DISCOVERY_TYPES;
  const parsed = raw
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
  return parsed.length ? parsed : DEFAULT_DISCOVERY_TYPES;
}

function parseSummary(raw: unknown): DiscoveryRunSummary | null {
  if (!isRecord(raw) || typeof raw["ranAt"] !== "string") return null;
  const addedRaw = Array.isArray(raw["addedClinics"]) ? raw["addedClinics"] : [];
  const addedClinics: DiscoveryRunClinicItem[] = addedRaw
    .filter(isRecord)
    .map((c) => ({
      id: typeof c["id"] === "string" ? c["id"] : "",
      name: typeof c["name"] === "string" ? c["name"] : "",
      shortCode: typeof c["shortCode"] === "string" ? c["shortCode"] : "",
      bookingUrl: typeof c["bookingUrl"] === "string" ? c["bookingUrl"] : "",
      hub: typeof c["hub"] === "string" ? c["hub"] : "",
      radiusKm: Number(c["radiusKm"]) || 0,
    }))
    .filter((c) => c.name);
  return {
    ranAt: raw["ranAt"],
    addedCount: clampInt(raw["addedCount"], addedClinics.length, 0, 1000),
    skippedCount: clampInt(raw["skippedCount"], 0, 0, 10000),
    dryRun: Boolean(raw["dryRun"]),
    hubLabel: typeof raw["hubLabel"] === "string" ? raw["hubLabel"] : "",
    radiusKm: Number(raw["radiusKm"]) || 0,
    ...(typeof raw["indexNowOk"] === "boolean" ? { indexNowOk: raw["indexNowOk"] } : {}),
    addedClinics,
    error: typeof raw["error"] === "string" ? raw["error"] : null,
  };
}

/** Parses persisted discovery scheduler config & cursor from `app_settings`. */
export function parseDiscoveryState(raw: unknown): ClinicDiscoveryState {
  if (!isRecord(raw)) {
    return {
      enabled: true,
      dailyLimit: DEFAULT_DAILY_DISCOVERY_LIMIT,
      minRating: 4.0,
      minReviews: 15,
      hubs: DEFAULT_DISCOVERY_HUBS,
      radiiKm: DEFAULT_DISCOVERY_RADII_KM,
      includedTypes: DEFAULT_DISCOVERY_TYPES,
      currentHubIndex: 0,
      currentRadiusIndex: 0,
      seenPlaceIds: [],
      totalAddedAllTime: 0,
      lastRunAt: null,
      lastRunSummary: null,
    };
  }
  const hubs = parseHubs(raw["hubs"]);
  const radiiKm = parseRadii(raw["radiiKm"]);
  const minRatingNum = Number(raw["minRating"]);
  return {
    enabled: typeof raw["enabled"] === "boolean" ? raw["enabled"] : true,
    dailyLimit: clampInt(raw["dailyLimit"], DEFAULT_DAILY_DISCOVERY_LIMIT, 1, 25),
    minRating:
      Number.isFinite(minRatingNum) && minRatingNum >= 1 && minRatingNum <= 5
        ? minRatingNum
        : 4.0,
    minReviews: clampInt(raw["minReviews"], 15, 0, 5000),
    hubs,
    radiiKm,
    includedTypes: parseTypes(raw["includedTypes"]),
    currentHubIndex: clampInt(raw["currentHubIndex"], 0, 0, Math.max(0, hubs.length - 1)),
    currentRadiusIndex: clampInt(raw["currentRadiusIndex"], 0, 0, Math.max(0, radiiKm.length - 1)),
    seenPlaceIds: Array.isArray(raw["seenPlaceIds"])
      ? raw["seenPlaceIds"].filter((v): v is string => typeof v === "string" && Boolean(v)).slice(-5000)
      : [],
    totalAddedAllTime: clampInt(raw["totalAddedAllTime"], 0, 0, 1_000_000),
    lastRunAt: typeof raw["lastRunAt"] === "string" ? raw["lastRunAt"] : null,
    lastRunSummary: parseSummary(raw["lastRunSummary"]),
  };
}
