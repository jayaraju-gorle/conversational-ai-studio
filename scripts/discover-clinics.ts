#!/usr/bin/env bun
/**
 * Continuous expanding-radius clinic discovery & WhatsApp outreach generator.
 *
 * Uses the official Google Places API (New) to discover nearby clinics, enriches them
 * with public website info, optionally imports them into Supabase, and writes a
 * human-ready WhatsApp outreach queue (Markdown + CSV).
 *
 * Usage:
 *   # 1. Dry-run preview (default: Kondapur, auto-expanding 2 -> 5 -> 10 -> 15 km):
 *   GOOGLE_PLACES_API_KEY=... bun run scripts/discover-clinics.ts --limit 10
 *
 *   # 2. Import discovered clinics into Supabase + generate outreach links:
 *   GOOGLE_PLACES_API_KEY=... SUPABASE_SERVICE_ROLE_KEY=... CLINIC_OWNER_USER_ID=... \
 *     bun run scripts/discover-clinics.ts --limit 10 --import
 *
 * Options:
 *   --lat <num>          Center latitude (default: 17.4600 — Kondapur, Hyderabad)
 *   --lng <num>          Center longitude (default: 78.3600 — Kondapur, Hyderabad)
 *   --radii <list>       Comma-separated km steps (default: 2,5,10,15)
 *   --types <list>       Google Places types (default: dentist,doctor,medical_clinic)
 *   --limit <num>        Max new clinics per run (default: 10)
 *   --import             Insert into Supabase (otherwise dry-run only)
 *   --reset-state        Clear saved discovery cursor/state
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  CLINIC_SAMPLE,
  clinicKnowledge,
  clinicPrompt,
  receptionistAudience,
} from "../src/lib/clinic";
import {
  buildClinicOutreachMessage,
  cleanClinicName,
  extractPublicWebsiteHints,
  generateClinicShortCode,
  isQualifiedClinic,
  placeToClinicInput,
  type DiscoveredPlace,
} from "../src/lib/clinic-discovery";

const STATE_DIR = resolve(process.cwd(), "data");
const STATE_PATH = resolve(STATE_DIR, "clinic-discovery-state.json");
const OUTREACH_MD_PATH = resolve(STATE_DIR, "outreach-queue.md");
const OUTREACH_CSV_PATH = resolve(STATE_DIR, "outreach-queue.csv");
const IMPORT_JSON_PATH = resolve(STATE_DIR, "discovered-clinics.json");
const SITE_ORIGIN = "https://conversationalaistudio.online";

interface DiscoveryState {
  currentRadiusIndex: number;
  seenPlaceIds: string[];
  importedPlaceIds: string[];
  lastRunAt: string;
}

function arg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(name);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1]! : fallback;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

function loadState(reset: boolean): DiscoveryState {
  if (!reset && existsSync(STATE_PATH)) {
    try {
      return JSON.parse(readFileSync(STATE_PATH, "utf8")) as DiscoveryState;
    } catch {
      // fall through to fresh state
    }
  }
  return {
    currentRadiusIndex: 0,
    seenPlaceIds: [],
    importedPlaceIds: [],
    lastRunAt: "",
  };
}

async function searchNearbyPlaces(params: {
  apiKey: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  includedTypes: string[];
  maxResultCount: number;
}): Promise<DiscoveredPlace[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": params.apiKey,
      "X-Goog-FieldMask": [
        "places.id",
        "places.displayName",
        "places.formattedAddress",
        "places.nationalPhoneNumber",
        "places.internationalPhoneNumber",
        "places.websiteUri",
        "places.googleMapsUri",
        "places.rating",
        "places.userRatingCount",
        "places.primaryTypeDisplayName",
        "places.regularOpeningHours.periods",
      ].join(","),
    },
    body: JSON.stringify({
      includedPrimaryTypes: params.includedTypes,
      maxResultCount: Math.min(20, params.maxResultCount),
      rankPreference: "POPULARITY",
      locationRestriction: {
        circle: {
          center: { latitude: params.lat, longitude: params.lng },
          radius: params.radiusMeters,
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google Places API error (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = (await res.json()) as { places?: DiscoveredPlace[] };
  return data.places ?? [];
}

async function fetchPublicWebsiteHints(url?: string) {
  if (!url) return undefined;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "ConversationalFlowsStudio-ClinicDiscovery/1.0" },
    });
    if (!res.ok) return undefined;
    const html = await res.text();
    return extractPublicWebsiteHints(html.slice(0, 120_000));
  } catch {
    return undefined;
  }
}

async function fetchExistingPublicClinics(): Promise<{
  names: Set<string>;
  codes: Set<string>;
}> {
  const names = new Set<string>();
  const codes = new Set<string>();
  try {
    const res = await fetch(`${SITE_ORIGIN}/api/public/clinics`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { names, codes };
    const data = (await res.json()) as {
      clinics?: Array<{ name?: string; short_code?: string }>;
    };
    for (const c of data.clinics ?? []) {
      if (c.name) names.add(c.name.trim().toLowerCase());
      if (c.short_code) codes.add(c.short_code.trim().toUpperCase());
    }
  } catch {
    // non-fatal
  }
  return { names, codes };
}

function csvCell(v: string): string {
  return `"${v.replace(/"/g, '""')}"`;
}

async function main() {
  const apiKey = process.env["GOOGLE_PLACES_API_KEY"]?.trim();
  if (!apiKey) {
    console.error(
      "Missing GOOGLE_PLACES_API_KEY.\n" +
        "Enable 'Places API (New)' in Google Cloud Console, create an API key, and run:\n" +
        "  $env:GOOGLE_PLACES_API_KEY='your-key'; bun run scripts/discover-clinics.ts --limit 10",
    );
    process.exit(1);
  }

  const lat = Number(arg("--lat", "17.4600"));
  const lng = Number(arg("--lng", "78.3600"));
  const radiiKm = arg("--radii", "2,5,10,15")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((v) => Number.isFinite(v) && v > 0);
  const includedTypes = arg("--types", "dentist,dental_clinic,medical_clinic,doctor,physiotherapist")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const limit = Math.max(1, Number(arg("--limit", "10")));
  const minRating = Number(arg("--min-rating", "4.0"));
  const minReviews = Number(arg("--min-reviews", "15"));
  const doImport = hasFlag("--import");
  const resetState = hasFlag("--reset-state");

  let db: ReturnType<typeof createClient> | null = null;
  let ownerUserId = process.env["CLINIC_OWNER_USER_ID"]?.trim() ?? "";
  if (doImport) {
    const supabaseUrl = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
    const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
    const publishableKey =
      process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    const adminEmail = process.env["ADMIN_EMAIL"]?.trim();
    const adminPassword = process.env["ADMIN_PASSWORD"]?.trim();
    const accessToken = process.env["SUPABASE_ACCESS_TOKEN"]?.trim();

    if (!supabaseUrl) {
      console.error("Missing SUPABASE_URL in .env");
      process.exit(1);
    }

    if (serviceRoleKey && ownerUserId) {
      db = createClient(supabaseUrl, serviceRoleKey);
    } else if (publishableKey && adminEmail && adminPassword) {
      db = createClient(supabaseUrl, publishableKey);
      const { data: authData, error: authErr } = await db.auth.signInWithPassword({
        email: adminEmail,
        password: adminPassword,
      });
      if (authErr || !authData.user) {
        console.error(`Admin sign-in failed: ${authErr?.message ?? "No user returned"}`);
        process.exit(1);
      }
      ownerUserId = authData.user.id;
    } else if (publishableKey && accessToken) {
      db = createClient(supabaseUrl, publishableKey, {
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
      });
      const { data: userData, error: userErr } = await db.auth.getUser(accessToken);
      if (userErr || !userData.user) {
        console.error(`Invalid SUPABASE_ACCESS_TOKEN: ${userErr?.message ?? "Expired or invalid"}`);
        process.exit(1);
      }
      ownerUserId = userData.user.id;
    } else {
      console.error(
        "To use --import on Lovable Cloud, set either:\n" +
          "  1) ADMIN_EMAIL + ADMIN_PASSWORD in .env.local (uses your existing publishable key), OR\n" +
          "  2) SUPABASE_ACCESS_TOKEN in .env.local (if you sign in with Google OAuth).",
      );
      process.exit(1);
    }
  }

  mkdirSync(STATE_DIR, { recursive: true });
  const state = loadState(resetState);
  const seenSet = new Set(state.seenPlaceIds);
  const existing = await fetchExistingPublicClinics();

  const discovered: Array<{
    place: DiscoveredPlace;
    clinicInput: ReturnType<typeof placeToClinicInput>;
    radiusKm: number;
    shortCode: string;
    bookingUrl: string;
    waDemoUrl: string;
    outreachUrl: string;
    portalUrl: string;
    imported: boolean;
  }> = [];

  for (let idx = state.currentRadiusIndex; idx < radiiKm.length && discovered.length < limit; idx++) {
    const radiusKm = radiiKm[idx]!;
    console.log(`\nSearching within ${radiusKm} km of (${lat}, ${lng})...`);
    const places = await searchNearbyPlaces({
      apiKey,
      lat,
      lng,
      radiusMeters: radiusKm * 1000,
      includedTypes,
      maxResultCount: 20,
    });

    let addedAtRadius = 0;
    for (const place of places) {
      if (discovered.length >= limit) break;
      if (!isQualifiedClinic(place, { minRating, minReviews, requirePhone: true })) continue;
      const name = cleanClinicName(place.displayName?.text?.trim() ?? "");
      if (!name || seenSet.has(place.id) || existing.names.has(name.toLowerCase())) continue;

      seenSet.add(place.id);
      existing.names.add(name.toLowerCase());
      const shortCode = generateClinicShortCode(name, existing.codes);
      existing.codes.add(shortCode);

      const hints = await fetchPublicWebsiteHints(place.websiteUri);
      const clinicInput = placeToClinicInput(place, hints);
      const outreach = buildClinicOutreachMessage({
        clinicName: clinicInput.name,
        shortCode,
        siteOrigin: SITE_ORIGIN,
      });

      let portalUrl = "";
      let imported = false;
      if (doImport && db && ownerUserId) {
        const firm = receptionistAudience(clinicInput.name, clinicInput.doctors) === "client";
        const { data: kbRow, error: kbErr } = await db
          .from("knowledge_bases")
          .insert({
            user_id: ownerUserId,
            name: `${clinicInput.name} — ${firm ? "firm" : "clinic"} guide`,
            content: clinicKnowledge(clinicInput),
            updated_at: new Date().toISOString(),
          } as never)
          .select("id")
          .single();
        if (kbErr || !kbRow) throw kbErr ?? new Error("KB insert failed");

        const kbId = (kbRow as { id: string }).id;
        const { data: scRow, error: scErr } = await db
          .from("custom_scenarios")
          .insert({
            user_id: ownerUserId,
            label: `${clinicInput.name} assistant`,
            prompt: clinicPrompt(clinicInput.name, clinicInput.doctors),
            sample: CLINIC_SAMPLE,
            kb_ids: [kbId],
            updated_at: new Date().toISOString(),
          } as never)
          .select("id")
          .single();
        if (scErr || !scRow) throw scErr ?? new Error("Scenario insert failed");

        const scenarioId = (scRow as { id: string }).id;
        const { data: clinicRow, error: cErr } = await db
          .from("clinics")
          .insert({
            ...clinicInput,
            owner_id: ownerUserId,
            test_code: shortCode,
            kb_id: kbId,
            scenario_id: scenarioId,
            call_settings: {
              last_updated_by: "Clinic Discovery Script",
              last_updated_at: new Date().toISOString(),
              google_place_id: place.id,
            },
            updated_at: new Date().toISOString(),
          } as never)
          .select("id,portal_token")
          .single();
        if (cErr || !clinicRow) throw cErr ?? new Error("Clinic insert failed");

        const token = (clinicRow as { portal_token?: string }).portal_token;
        portalUrl = token ? `${SITE_ORIGIN}/portal/${token}` : "";
        imported = true;
        state.importedPlaceIds.push(place.id);
      }

      discovered.push({
        place,
        clinicInput,
        radiusKm,
        shortCode,
        bookingUrl: outreach.bookingUrl,
        waDemoUrl: outreach.waDemoUrl,
        outreachUrl: outreach.outreachHref(clinicInput.phone) ?? "",
        portalUrl,
        imported,
      });
      addedAtRadius++;
    }

    if (addedAtRadius === 0 && idx + 1 < radiiKm.length) {
      state.currentRadiusIndex = idx + 1;
      console.log(`Radius ${radiusKm} km exhausted — expanding to ${radiiKm[idx + 1]} km.`);
    }
  }

  state.seenPlaceIds = [...seenSet];
  state.lastRunAt = new Date().toISOString();
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));

  const mdLines = [
    `# Clinic Discovery & WhatsApp Outreach Queue`,
    ``,
    `- **Generated:** ${state.lastRunAt}`,
    `- **Mode:** ${doImport ? "Imported to Supabase" : "Dry-run preview (re-run with --import to save)"}`,
    `- **Center:** ${lat}, ${lng} | **Current Radius:** ${radiiKm[state.currentRadiusIndex]} km`,
    ``,
    `| # | Clinic | Radius | Rating | Phone | Booking Page | WhatsApp Outreach |`,
    `|---|---|---|---|---|---|---|`,
    ...discovered.map((d, i) => {
      const name = cleanClinicName(d.place.displayName?.text ?? "Clinic");
      const rating = d.place.rating ? `${d.place.rating} (${d.place.userRatingCount ?? 0})` : "—";
      const phone = d.place.internationalPhoneNumber || d.place.nationalPhoneNumber || "—";
      const waLink = d.outreachUrl ? `[Send WA](${d.outreachUrl})` : "No phone";
      return `| ${i + 1} | **${name}** (\`${d.shortCode}\`) | ${d.radiusKm} km | ${rating} | ${phone} | [Booking Page](${d.bookingUrl}) | ${waLink} |`;
    }),
    "",
  ];
  writeFileSync(OUTREACH_MD_PATH, mdLines.join("\n"));

  const csvLines = [
    ["Clinic", "ShortCode", "RadiusKm", "Rating", "Reviews", "Phone", "Address", "Website", "BookingURL", "WhatsAppOutreachURL", "StaffPortalURL", "Imported"].join(","),
    ...discovered.map((d) =>
      [
        cleanClinicName(d.place.displayName?.text ?? ""),
        d.shortCode,
        String(d.radiusKm),
        String(d.place.rating ?? ""),
        String(d.place.userRatingCount ?? ""),
        d.place.internationalPhoneNumber || d.place.nationalPhoneNumber || "",
        d.place.formattedAddress ?? "",
        d.place.websiteUri ?? "",
        d.bookingUrl,
        d.outreachUrl,
        d.portalUrl,
        String(d.imported),
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  writeFileSync(OUTREACH_CSV_PATH, csvLines.join("\n"));

  const importPayload = discovered.map((d) => ({
    shortCode: d.shortCode,
    clinic: d.clinicInput,
    rating: d.place.rating ?? null,
    reviews: d.place.userRatingCount ?? null,
    radiusKm: d.radiusKm,
    bookingUrl: d.bookingUrl,
    outreachUrl: d.outreachUrl,
  }));
  writeFileSync(IMPORT_JSON_PATH, JSON.stringify(importPayload, null, 2));

  console.log(`\nFound ${discovered.length} new clinic(s).`);
  console.log(
    `Outreach queue saved to:\n  - ${OUTREACH_MD_PATH}\n  - ${OUTREACH_CSV_PATH}\n  - ${IMPORT_JSON_PATH}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
