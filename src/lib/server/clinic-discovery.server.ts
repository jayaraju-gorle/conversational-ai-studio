import { buildClinicSlug } from "@/lib/ai-booking";
import { mergeClinicCrm, type ClinicCrmData } from "@/lib/business-crm";
import {
  CLINIC_SAMPLE,
  clinicKnowledge,
  clinicPrompt,
  receptionistAudience,
} from "@/lib/clinic";
import {
  buildClinicOutreachMessage,
  cleanClinicName,
  EXCLUDED_GOOGLE_PLACE_TYPES,
  extractPublicWebsiteHints,
  generateClinicShortCode,
  isQualifiedClinic,
  normalizeClinicWebsiteHost,
  placeToClinicInput,
  type DiscoveredPlace,
} from "@/lib/clinic-discovery";
import {
  CLINIC_DISCOVERY_STATE_KEY,
  parseDiscoveryState,
  type ClinicDiscoveryState,
  type DiscoveryRunClinicItem,
  type DiscoveryRunSummary,
} from "@/lib/clinic-discovery-config";
import {
  buildClinicIndexNowUrls,
  INDEXNOW_ORIGIN,
  submitUrlsToIndexNow,
} from "@/lib/server/indexnow.server";

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

const ADMIN_DIGEST_TO = "gorlej2015@email.iimcal.ac.in";

export interface RunDiscoveryOptions {
  limit?: number | undefined;
  dryRun?: boolean | undefined;
  force?: boolean | undefined;
  ownerUserId?: string | undefined;
  apiKey?: string | undefined;
  siteOrigin?: string | undefined;
  fetchImpl?: typeof fetch | undefined;
}

export interface RunDiscoveryResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  summary: DiscoveryRunSummary;
  state: ClinicDiscoveryState;
}

async function searchNearbyPlaces(params: {
  apiKey: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  includedTypes: string[];
  maxResultCount: number;
  fetchImpl: typeof fetch;
}): Promise<DiscoveredPlace[]> {
  const { fetchImpl } = params;
  const includedSet = new Set(params.includedTypes);
  const excludedTypes = EXCLUDED_GOOGLE_PLACE_TYPES.filter((t) => !includedSet.has(t));
  const res = await fetchImpl("https://places.googleapis.com/v1/places:searchNearby", {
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
        "places.primaryType",
        "places.types",
        "places.primaryTypeDisplayName",
        "places.regularOpeningHours.periods",
      ].join(","),
    },
    body: JSON.stringify({
      includedPrimaryTypes: params.includedTypes,
      ...(excludedTypes.length > 0 ? { excludedTypes } : {}),
      maxResultCount: Math.min(20, params.maxResultCount),
      rankPreference: "DISTANCE",
      locationRestriction: {
        circle: {
          center: { latitude: params.lat, longitude: params.lng },
          radius: params.radiusMeters,
        },
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google Places API error (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = (await res.json()) as { places?: DiscoveredPlace[] };
  return data.places ?? [];
}

async function fetchPublicWebsiteHints(url: string | undefined, fetchImpl: typeof fetch) {
  if (!url) return undefined;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(4500),
      headers: { "User-Agent": "ConversationalFlowsStudio-ClinicDiscovery/1.0" },
    });
    if (!res.ok) return undefined;
    const html = await res.text();
    return extractPublicWebsiteHints(html.slice(0, 120_000));
  } catch {
    return undefined;
  }
}

async function resolveOwnerUserId(db: Db, explicit?: string): Promise<string> {
  const envOwner = explicit?.trim() || process.env["CLINIC_OWNER_USER_ID"]?.trim();
  if (envOwner) return envOwner;
  const { data } = await db
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle();
  if (data?.user_id) return data.user_id;
  throw new Error("Could not resolve a clinic owner account (set CLINIC_OWNER_USER_ID or an admin in user_roles).");
}

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendDiscoveryDigestEmail(
  summary: DiscoveryRunSummary,
  fetchImpl: typeof fetch,
) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!apiKey || !resendKey || summary.dryRun || summary.addedClinics.length === 0) return;
  const rows = summary.addedClinics
    .map(
      (c, i) =>
        `<tr><td style="padding:4px 8px">${i + 1}</td><td style="padding:4px 8px"><strong>${esc(c.name)}</strong> (${esc(c.shortCode)})</td><td style="padding:4px 8px">${esc(c.hub)} · ${c.radiusKm} km</td><td style="padding:4px 8px"><a href="${esc(c.bookingUrl)}">Open page</a></td></tr>`,
    )
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px">
    <h2 style="margin:0 0 10px">Daily Clinic Discovery: ${summary.addedCount} new clinic${summary.addedCount === 1 ? "" : "s"} added</h2>
    <p style="font-size:13px;color:#555">Hub: ${esc(summary.hubLabel)} (${summary.radiusKm} km) · Skipped duplicates/unqualified: ${summary.skippedCount}</p>
    <table style="border-collapse:collapse;font-size:13px;width:100%">
      <thead><tr style="text-align:left;border-bottom:1px solid #ddd"><th style="padding:4px 8px">#</th><th style="padding:4px 8px">Clinic</th><th style="padding:4px 8px">Area</th><th style="padding:4px 8px">Page</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="font-size:12px;color:#888;margin-top:14px">All newly created pages include a "Claim this business" flow and were submitted to IndexNow.</p>
  </div>`;
  try {
    await fetchImpl("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify({
        from: "Conversational Flows Studio <onboarding@resend.dev>",
        to: [ADMIN_DIGEST_TO],
        subject: `Daily discovery: ${summary.addedCount} new clinic page${summary.addedCount === 1 ? "" : "s"} live`,
        html,
      }),
    });
  } catch (err) {
    console.error("discovery digest email failed", err);
  }
}

export async function loadDiscoveryState(db: Db): Promise<ClinicDiscoveryState> {
  const { data } = await db
    .from("app_settings")
    .select("value")
    .eq("key", CLINIC_DISCOVERY_STATE_KEY)
    .maybeSingle();
  return parseDiscoveryState(data?.value);
}

export async function saveDiscoveryState(db: Db, state: ClinicDiscoveryState): Promise<void> {
  const { error } = await db.from("app_settings").upsert({
    key: CLINIC_DISCOVERY_STATE_KEY,
    value: state as never,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Failed to save discovery state: ${error.message}`);
}

/** Runs one automated clinic discovery batch (default 10 new clinics/day), persisting cursor and state in `app_settings`. */
export async function runAutomatedClinicDiscovery(
  db: Db,
  options: RunDiscoveryOptions = {},
): Promise<RunDiscoveryResult> {
  const fetchImpl: typeof fetch =
    options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const origin = (options.siteOrigin ?? INDEXNOW_ORIGIN).replace(/\/+$/, "");
  const state = await loadDiscoveryState(db);
  const nowIso = new Date().toISOString();

  if (!state.enabled && !options.force) {
    const activeHub = state.hubs[state.currentHubIndex] ?? state.hubs[0]!;
    const activeRadius = state.radiiKm[state.currentRadiusIndex] ?? state.radiiKm[0] ?? 2;
    const summary: DiscoveryRunSummary = {
      ranAt: nowIso,
      addedCount: 0,
      skippedCount: 0,
      dryRun: Boolean(options.dryRun),
      hubLabel: activeHub.label,
      radiusKm: activeRadius,
      addedClinics: [],
    };
    return {
      ok: true,
      skipped: true,
      reason: "Daily clinic discovery is paused in settings.",
      summary,
      state,
    };
  }

  const apiKey = options.apiKey?.trim() || process.env["GOOGLE_PLACES_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("GOOGLE_PLACES_API_KEY is not configured.");
  }

  const limit = Math.max(1, Math.min(25, options.limit ?? state.dailyLimit));
  const dryRun = Boolean(options.dryRun);
  const ownerUserId = dryRun ? "dry-run" : await resolveOwnerUserId(db, options.ownerUserId);

  const { data: existingRows, error: existingErr } = await db
    .from("clinics")
    .select("id,name,test_code,call_settings")
    .limit(5000);
  if (existingErr) throw new Error(`Failed to load existing clinics: ${existingErr.message}`);

  const existingNames = new Set<string>();
  const existingCodes = new Set<string>();
  const existingWebsiteHosts = new Set<string>();
  const seenPlaceIds = new Set<string>(state.seenPlaceIds);

  for (const row of existingRows ?? []) {
    if (typeof row.name === "string" && row.name.trim()) {
      existingNames.add(row.name.trim().toLowerCase());
    }
    if (typeof row.test_code === "string" && row.test_code.trim()) {
      existingCodes.add(row.test_code.trim().toUpperCase());
    }
    const cs = row.call_settings as Record<string, unknown> | null;
    if (cs && typeof cs["google_place_id"] === "string" && cs["google_place_id"].trim()) {
      seenPlaceIds.add(cs["google_place_id"].trim());
    }
    if (cs && typeof cs["website_uri"] === "string") {
      const host = normalizeClinicWebsiteHost(cs["website_uri"]);
      if (host) existingWebsiteHosts.add(host);
    }
  }

  const addedClinics: DiscoveryRunClinicItem[] = [];
  const indexNowUrls: string[] = [];
  let skippedCount = 0;
  let hubIndex = state.currentHubIndex;
  let radiusIndex = state.currentRadiusIndex;
  let lastHubLabel = state.hubs[hubIndex]?.label ?? state.hubs[0]!.label;
  let lastRadiusKm = state.radiiKm[radiusIndex] ?? state.radiiKm[0] ?? 2;
  // Cap upstream Places requests per run so serverless execution stays fast and within quota.
  const maxPlacesCalls = 8;
  let placesCalls = 0;

  while (
    addedClinics.length < limit &&
    hubIndex < state.hubs.length &&
    placesCalls < maxPlacesCalls
  ) {
    const hub = state.hubs[hubIndex]!;
    const radiusKm = state.radiiKm[radiusIndex] ?? state.radiiKm[0] ?? 2;
    lastHubLabel = hub.label;
    lastRadiusKm = radiusKm;
    placesCalls += 1;

    const places = await searchNearbyPlaces({
      apiKey,
      lat: hub.lat,
      lng: hub.lng,
      radiusMeters: radiusKm * 1000,
      includedTypes: state.includedTypes,
      maxResultCount: 20,
      fetchImpl,
    });

    // If a standalone website domain appears 2+ times in the same nearby response, it's a multi-branch chain — skip all its branches.
    const hostCounts = new Map<string, number>();
    for (const p of places) {
      const host = normalizeClinicWebsiteHost(p.websiteUri);
      if (host) hostCounts.set(host, (hostCounts.get(host) ?? 0) + 1);
    }

    let addedThisRadius = 0;
    for (const place of places) {
      if (addedClinics.length >= limit) break;
      const websiteHost = normalizeClinicWebsiteHost(place.websiteUri);
      if (
        (websiteHost && (hostCounts.get(websiteHost) ?? 0) >= 2) ||
        (websiteHost && existingWebsiteHosts.has(websiteHost)) ||
        !isQualifiedClinic(place, {
          minRating: state.minRating,
          minReviews: state.minReviews,
          requirePhone: true,
        })
      ) {
        skippedCount += 1;
        continue;
      }

      const cleanName = cleanClinicName(place.displayName?.text?.trim() ?? "");
      if (!cleanName || seenPlaceIds.has(place.id) || existingNames.has(cleanName.toLowerCase())) {
        skippedCount += 1;
        continue;
      }

      seenPlaceIds.add(place.id);
      existingNames.add(cleanName.toLowerCase());
      if (websiteHost) existingWebsiteHosts.add(websiteHost);
      const shortCode = generateClinicShortCode(cleanName, existingCodes);
      existingCodes.add(shortCode);

      const hints = await fetchPublicWebsiteHints(place.websiteUri, fetchImpl);
      const clinicInput = placeToClinicInput(place, hints);
      const slug = buildClinicSlug(clinicInput.name, shortCode);
      const bookingUrl = `${origin}/c/${encodeURIComponent(slug)}`;

      let createdId = `dry-run-${place.id}`;
      if (!dryRun) {
        const firm = receptionistAudience(clinicInput.name, clinicInput.doctors) === "client";
        const { data: kbRow, error: kbErr } = await db
          .from("knowledge_bases")
          .insert({
            user_id: ownerUserId,
            name: `${clinicInput.name} — ${firm ? "firm" : "clinic"} guide`,
            content: clinicKnowledge(clinicInput),
            updated_at: nowIso,
          } as never)
          .select("id")
          .single();
        if (kbErr || !kbRow) throw new Error(`KB insert failed for ${clinicInput.name}: ${kbErr?.message ?? "unknown"}`);

        const kbId = (kbRow as { id: string }).id;
        const { data: scRow, error: scErr } = await db
          .from("custom_scenarios")
          .insert({
            user_id: ownerUserId,
            label: `${clinicInput.name} assistant`,
            prompt: clinicPrompt(clinicInput.name, clinicInput.doctors),
            sample: CLINIC_SAMPLE,
            kb_ids: [kbId],
            updated_at: nowIso,
          } as never)
          .select("id")
          .single();
        if (scErr || !scRow) throw new Error(`Scenario insert failed for ${clinicInput.name}: ${scErr?.message ?? "unknown"}`);

        const scenarioId = (scRow as { id: string }).id;
        const callSettingsPayload = {
          last_updated_by: "Daily Auto-Discovery",
          last_updated_at: nowIso,
          source: "auto_discovery",
          google_place_id: place.id,
          google_rating: place.rating ?? null,
          google_reviews: place.userRatingCount ?? null,
          website_uri: place.websiteUri ?? null,
          discovery_hub: hub.label,
          discovery_radius_km: radiusKm,
          claim: { status: "unclaimed" },
        };
        const { data: clinicRow, error: cErr } = await db
          .from("clinics")
          .insert({
            ...clinicInput,
            owner_id: ownerUserId,
            test_code: shortCode,
            kb_id: kbId,
            scenario_id: scenarioId,
            call_settings: callSettingsPayload,
            updated_at: nowIso,
          } as never)
          .select("id")
          .single();
        if (cErr || !clinicRow) throw new Error(`Clinic insert failed for ${clinicInput.name}: ${cErr?.message ?? "unknown"}`);
        createdId = (clinicRow as { id: string }).id;
        const { isClinicIndexable } = await import("@/lib/clinic-seo");
        if (
          isClinicIndexable({
            claimStatus: "unclaimed",
            callSettings: callSettingsPayload,
            doctors: clinicInput.doctors,
            notes: clinicInput.notes,
          })
        ) {
          indexNowUrls.push(
            ...buildClinicIndexNowUrls({ id: createdId, name: clinicInput.name, shortCode }),
          );
        }
      }

      addedClinics.push({
        id: createdId,
        name: clinicInput.name,
        shortCode,
        bookingUrl,
        hub: hub.label,
        radiusKm,
      });
      addedThisRadius += 1;
    }

    // Advance radius (or move to next city hub) when this search circle yielded no new clinics.
    if (addedThisRadius === 0 || addedClinics.length < limit) {
      if (radiusIndex + 1 < state.radiiKm.length) {
        radiusIndex += 1;
      } else if (hubIndex + 1 < state.hubs.length) {
        hubIndex += 1;
        radiusIndex = 0;
      } else {
        // Reached the end of all configured hubs; wrap back to hub 0 to pick up newly opened clinics on future cycles.
        hubIndex = 0;
        radiusIndex = 0;
        break;
      }
    }
  }

  let indexNowOk: boolean | undefined;
  if (!dryRun && indexNowUrls.length > 0) {
    const ping = await submitUrlsToIndexNow(indexNowUrls, { requestOrigin: origin }).catch(() => ({
      ok: false,
      urls: indexNowUrls,
    }));
    indexNowOk = ping.ok;
  }

  const summary: DiscoveryRunSummary = {
    ranAt: nowIso,
    addedCount: addedClinics.length,
    skippedCount,
    dryRun,
    hubLabel: lastHubLabel,
    radiusKm: lastRadiusKm,
    ...(indexNowOk !== undefined ? { indexNowOk } : {}),
    addedClinics,
    error: null,
  };

  const nextState: ClinicDiscoveryState = dryRun
    ? { ...state, lastRunSummary: summary }
    : {
        ...state,
        currentHubIndex: hubIndex,
        currentRadiusIndex: radiusIndex,
        seenPlaceIds: [...seenPlaceIds].slice(-5000),
        totalAddedAllTime: state.totalAddedAllTime + addedClinics.length,
        lastRunAt: nowIso,
        lastRunSummary: summary,
      };

  if (!dryRun) {
    await saveDiscoveryState(db, nextState);
    await sendDiscoveryDigestEmail(summary, fetchImpl);
  }

  return { ok: true, summary, state: nextState };
}

const PLACES_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.rating",
  "places.userRatingCount",
  "places.primaryType",
  "places.types",
  "places.primaryTypeDisplayName",
  "places.regularOpeningHours.periods",
].join(",");

export interface OnDemandPlaceCandidate {
  placeId: string;
  name: string;
  address: string;
  phone: string;
  websiteUri: string | null;
  googleMapsUri: string | null;
  rating: number | null;
  reviews: number | null;
  primaryTypeDisplayName: string | null;
  alreadyOnboarded: boolean;
  existingClinicId: string | null;
  existingSlug: string | null;
  place: DiscoveredPlace;
}

/** Searches Google Places (New) Text Search on demand for a specific clinic name/location. */
export async function searchClinicCandidatesByText(
  db: Db,
  params: {
    query: string;
    apiKey?: string | undefined;
    fetchImpl?: typeof fetch | undefined;
  },
): Promise<OnDemandPlaceCandidate[]> {
  const query = params.query.trim();
  if (!query) return [];
  const apiKey = params.apiKey?.trim() || process.env["GOOGLE_PLACES_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("GOOGLE_PLACES_API_KEY is not configured.");
  }
  const fetchImpl: typeof fetch =
    params.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  const res = await fetchImpl("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": PLACES_FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery: query,
      pageSize: 5,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google Places search error (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = (await res.json()) as { places?: DiscoveredPlace[] };
  const places = data.places ?? [];

  const { data: existingRows } = await db
    .from("clinics")
    .select("id,name,test_code,call_settings")
    .limit(5000);

  const byPlaceId = new Map<string, { id: string; slug: string }>();
  const byName = new Map<string, { id: string; slug: string }>();
  for (const row of existingRows ?? []) {
    const slug = row.test_code ? buildClinicSlug(row.name, row.test_code) : row.id;
    const entry = { id: row.id, slug };
    if (typeof row.name === "string" && row.name.trim()) {
      byName.set(row.name.trim().toLowerCase(), entry);
    }
    const cs = row.call_settings as Record<string, unknown> | null;
    if (cs && typeof cs["google_place_id"] === "string" && cs["google_place_id"].trim()) {
      byPlaceId.set(cs["google_place_id"].trim(), entry);
    }
  }

  return places.map((place) => {
    const cleanName = cleanClinicName(place.displayName?.text?.trim() || "Clinic") || "Clinic";
    const existing = byPlaceId.get(place.id) ?? byName.get(cleanName.toLowerCase()) ?? null;
    return {
      placeId: place.id,
      name: cleanName,
      address: place.formattedAddress ?? "",
      phone: place.internationalPhoneNumber || place.nationalPhoneNumber || "",
      websiteUri: place.websiteUri ?? null,
      googleMapsUri: place.googleMapsUri ?? null,
      rating: typeof place.rating === "number" ? place.rating : null,
      reviews: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
      primaryTypeDisplayName: place.primaryTypeDisplayName?.text?.trim() ?? null,
      alreadyOnboarded: Boolean(existing),
      existingClinicId: existing?.id ?? null,
      existingSlug: existing?.slug ?? null,
      place,
    };
  });
}

export interface OnboardFromPlaceResult {
  ok: true;
  alreadyExisted: boolean;
  id: string;
  name: string;
  shortCode: string;
  slug: string;
  phone: string;
  bookingUrl: string;
  waDemoUrl: string;
  whatsappOutreachUrl: string | null;
  doctorsCount: number;
  indexNowOk?: boolean;
}

/** Onboards a single specific clinic on demand from a selected Google Place + public website hints. */
export async function onboardClinicFromPlace(
  db: Db,
  params: {
    place: DiscoveredPlace;
    ownerUserId?: string | undefined;
    siteOrigin?: string | undefined;
    overridePhone?: string | undefined;
    overrideEmail?: string | undefined;
    crm?: ClinicCrmData | undefined;
    fetchImpl?: typeof fetch | undefined;
  },
): Promise<OnboardFromPlaceResult> {
  const fetchImpl: typeof fetch =
    params.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const origin = (params.siteOrigin ?? INDEXNOW_ORIGIN).replace(/\/+$/, "");
  const ownerUserId = await resolveOwnerUserId(db, params.ownerUserId);
  const nowIso = new Date().toISOString();

  const { data: existingRows, error: existingErr } = await db
    .from("clinics")
    .select("id,name,phone,test_code,call_settings")
    .limit(5000);
  if (existingErr) throw new Error(`Failed to check existing clinics: ${existingErr.message}`);

  const cleanName = cleanClinicName(params.place.displayName?.text?.trim() || "Clinic") || "Clinic";
  const existingCodes = new Set<string>();
  let matchedExisting: { id: string; name: string; phone: string; test_code: string | null } | null =
    null;

  for (const row of existingRows ?? []) {
    if (typeof row.test_code === "string" && row.test_code.trim()) {
      existingCodes.add(row.test_code.trim().toUpperCase());
    }
    const cs = row.call_settings as Record<string, unknown> | null;
    const samePlaceId =
      cs && typeof cs["google_place_id"] === "string" && cs["google_place_id"].trim() === params.place.id;
    const sameName =
      typeof row.name === "string" && row.name.trim().toLowerCase() === cleanName.toLowerCase();
    if (samePlaceId || sameName) {
      matchedExisting = {
        id: row.id,
        name: row.name,
        phone: row.phone ?? "",
        test_code: row.test_code ?? null,
      };
    }
  }

  if (matchedExisting) {
    const shortCode = matchedExisting.test_code || "";
    const slug = shortCode
      ? buildClinicSlug(matchedExisting.name, shortCode)
      : matchedExisting.id;
    const outreach = buildClinicOutreachMessage({
      clinicName: matchedExisting.name,
      shortCode: shortCode || slug,
      siteOrigin: origin,
    });
    const bestPhone = matchedExisting.phone || params.overridePhone?.trim() || "";
    return {
      ok: true,
      alreadyExisted: true,
      id: matchedExisting.id,
      name: matchedExisting.name,
      shortCode,
      slug,
      phone: bestPhone,
      bookingUrl: `${origin}/c/${encodeURIComponent(slug)}`,
      waDemoUrl: outreach.waDemoUrl,
      whatsappOutreachUrl: outreach.outreachHref(bestPhone),
      doctorsCount: 0,
    };
  }

  const hints = await fetchPublicWebsiteHints(params.place.websiteUri, fetchImpl);
  const clinicInput = placeToClinicInput(params.place, hints, {
    phone: params.overridePhone,
    email: params.overrideEmail,
  });
  const shortCode = generateClinicShortCode(clinicInput.name, existingCodes);
  const slug = buildClinicSlug(clinicInput.name, shortCode);

  const firm = receptionistAudience(clinicInput.name, clinicInput.doctors) === "client";
  const { data: kbRow, error: kbErr } = await db
    .from("knowledge_bases")
    .insert({
      user_id: ownerUserId,
      name: `${clinicInput.name} — ${firm ? "firm" : "clinic"} guide`,
      content: clinicKnowledge(clinicInput),
      updated_at: nowIso,
    } as never)
    .select("id")
    .single();
  if (kbErr || !kbRow) {
    throw new Error(`KB insert failed for ${clinicInput.name}: ${kbErr?.message ?? "unknown"}`);
  }
  const kbId = (kbRow as { id: string }).id;

  const { data: scRow, error: scErr } = await db
    .from("custom_scenarios")
    .insert({
      user_id: ownerUserId,
      label: `${clinicInput.name} assistant`,
      prompt: clinicPrompt(clinicInput.name, clinicInput.doctors),
      sample: CLINIC_SAMPLE,
      kb_ids: [kbId],
      updated_at: nowIso,
    } as never)
    .select("id")
    .single();
  if (scErr || !scRow) {
    throw new Error(`Scenario insert failed for ${clinicInput.name}: ${scErr?.message ?? "unknown"}`);
  }
  const scenarioId = (scRow as { id: string }).id;

  let callSettingsPayload: Record<string, unknown> = {
    last_updated_by: "On-Demand Auto-Onboard",
    last_updated_at: nowIso,
    source: "on_demand_lookup",
    google_place_id: params.place.id,
    google_rating: params.place.rating ?? null,
    google_reviews: params.place.userRatingCount ?? null,
    website_uri: params.place.websiteUri ?? null,
    claim: { status: "unclaimed" },
  };
  if (params.crm) {
    callSettingsPayload = mergeClinicCrm(callSettingsPayload, params.crm);
  }

  const { data: clinicRow, error: cErr } = await db
    .from("clinics")
    .insert({
      ...clinicInput,
      owner_id: ownerUserId,
      test_code: shortCode,
      kb_id: kbId,
      scenario_id: scenarioId,
      call_settings: callSettingsPayload,
      updated_at: nowIso,
    } as never)
    .select("id")
    .single();
  if (cErr || !clinicRow) {
    throw new Error(`Clinic insert failed for ${clinicInput.name}: ${cErr?.message ?? "unknown"}`);
  }
  const createdId = (clinicRow as { id: string }).id;

  let indexNowOk: boolean | undefined;
  const { isClinicIndexable } = await import("@/lib/clinic-seo");
  if (
    isClinicIndexable({
      claimStatus: "unclaimed",
      callSettings: callSettingsPayload,
      doctors: clinicInput.doctors,
      notes: clinicInput.notes,
    })
  ) {
    const urls = buildClinicIndexNowUrls({ id: createdId, name: clinicInput.name, shortCode });
    const ping = await submitUrlsToIndexNow(urls, { requestOrigin: origin }).catch(() => ({
      ok: false,
      urls,
    }));
    indexNowOk = ping.ok;
  }

  const outreach = buildClinicOutreachMessage({
    clinicName: clinicInput.name,
    shortCode,
    siteOrigin: origin,
  });

  return {
    ok: true,
    alreadyExisted: false,
    id: createdId,
    name: clinicInput.name,
    shortCode,
    slug,
    phone: clinicInput.phone,
    bookingUrl: outreach.bookingUrl,
    waDemoUrl: outreach.waDemoUrl,
    whatsappOutreachUrl: outreach.outreachHref(clinicInput.phone),
    doctorsCount: clinicInput.doctors.length,
    ...(indexNowOk !== undefined ? { indexNowOk } : {}),
  };
}
