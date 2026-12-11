import { afterEach, describe, expect, it, vi } from "vitest";
import { CLINIC_DISCOVERY_STATE_KEY } from "@/lib/clinic-discovery-config";
import {
  onboardClinicFromPlace,
  runAutomatedClinicDiscovery,
  searchClinicCandidatesByText,
} from "./clinic-discovery.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("runAutomatedClinicDiscovery", () => {
  it("discovers new qualified clinics up to limit, deduplicates existing places, sets unclaimed status, and persists state", async () => {
    const insertedClinics: Array<Record<string, unknown>> = [];
    const savedSettings: Array<{ key: string; value: Record<string, unknown> }> = [];

    const db = {
      from: vi.fn((table: string) => {
        if (table === "app_settings") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn(async () => ({
              data: {
                value: {
                  enabled: true,
                  dailyLimit: 2,
                  currentHubIndex: 0,
                  currentRadiusIndex: 0,
                  seenPlaceIds: ["place-already-seen"],
                  totalAddedAllTime: 5,
                },
              },
              error: null,
            })),
            upsert: vi.fn(async (row: { key: string; value: Record<string, unknown> }) => {
              savedSettings.push(row);
              return { error: null };
            }),
          };
        }
        if (table === "user_roles") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn(async () => ({ data: { user_id: "admin-user-1" }, error: null })),
          };
        }
        if (table === "clinics") {
          return {
            select: vi.fn().mockReturnValue({
              limit: vi.fn(async () => ({
                data: [
                  {
                    id: "existing-1",
                    name: "Existing Dental",
                    test_code: "EXISTING",
                    call_settings: { google_place_id: "place-existing-db" },
                  },
                ],
                error: null,
              })),
            }),
            insert: vi.fn((row: Record<string, unknown>) => {
              insertedClinics.push(row);
              return {
                select: vi.fn().mockReturnThis(),
                single: vi.fn(async () => ({
                  data: { id: `clinic-${insertedClinics.length}` },
                  error: null,
                })),
              };
            }),
          };
        }
        return {
          insert: vi.fn(() => ({
            select: vi.fn().mockReturnThis(),
            single: vi.fn(async () => ({ data: { id: `${table}-id-1` }, error: null })),
          })),
        };
      }),
    } as unknown as Parameters<typeof runAutomatedClinicDiscovery>[0];

    const placesPayload = {
      places: [
        {
          id: "place-already-seen",
          displayName: { text: "Already Seen Clinic" },
          internationalPhoneNumber: "+91 98765 00001",
          rating: 4.8,
          userRatingCount: 100,
        },
        {
          id: "place-low-rating",
          displayName: { text: "Low Rating Clinic" },
          internationalPhoneNumber: "+91 98765 00002",
          rating: 3.1,
          userRatingCount: 5,
        },
        {
          id: "place-new-1",
          displayName: { text: "Sparkle Dental Care | Best in Kondapur" },
          formattedAddress: "Kondapur, Hyderabad",
          internationalPhoneNumber: "+91 98765 11111",
          googleMapsUri: "https://maps.google.com/?cid=1",
          rating: 4.7,
          userRatingCount: 85,
          primaryTypeDisplayName: { text: "Dental Clinic" },
        },
        {
          id: "place-new-2",
          displayName: { text: "CarePlus Physiotherapy Clinic" },
          formattedAddress: "Kondapur, Hyderabad",
          internationalPhoneNumber: "+91 98765 22222",
          googleMapsUri: "https://maps.google.com/?cid=2",
          rating: 4.6,
          userRatingCount: 42,
          primaryTypeDisplayName: { text: "Physiotherapist" },
        },
        {
          id: "place-new-3",
          displayName: { text: "Third Clinic Beyond Limit" },
          formattedAddress: "Kondapur, Hyderabad",
          internationalPhoneNumber: "+91 98765 33333",
          rating: 4.9,
          userRatingCount: 60,
        },
      ],
    };

    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes("places.googleapis.com")) {
        return new Response(JSON.stringify(placesPayload), { status: 200 });
      }
      return new Response("", { status: 200 });
    }) as unknown as typeof fetch;

    const result = await runAutomatedClinicDiscovery(db, {
      apiKey: "test-places-key",
      fetchImpl: fetchMock,
      siteOrigin: "https://staging.conversationalaistudio.online",
    });

    expect(result.ok).toBe(true);
    expect(result.summary.addedCount).toBe(2);
    expect(result.summary.skippedCount).toBe(2);
    expect(result.summary.addedClinics.map((c) => c.name)).toEqual([
      "Sparkle Dental Care",
      "CarePlus Physiotherapy Clinic",
    ]);
    expect(insertedClinics).toHaveLength(2);
    expect((insertedClinics[0]!["call_settings"] as { claim: { status: string } }).claim.status).toBe(
      "unclaimed",
    );
    expect(savedSettings).toHaveLength(1);
    expect(savedSettings[0]!.key).toBe(CLINIC_DISCOVERY_STATE_KEY);
    expect(savedSettings[0]!.value["totalAddedAllTime"]).toBe(7);
  });

  it("skips execution when daily discovery is paused and force is not set", async () => {
    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({
          data: { value: { enabled: false, dailyLimit: 10 } },
          error: null,
        })),
      })),
    } as unknown as Parameters<typeof runAutomatedClinicDiscovery>[0];

    const result = await runAutomatedClinicDiscovery(db, { apiKey: "test-key" });
    expect(result.ok).toBe(true);
    expect(result.skipped).toBe(true);
    expect(result.summary.addedCount).toBe(0);
  });

  it("invokes fetch without binding an object as this (Cloudflare Workers Illegal invocation regression)", async () => {
    const db = {
      from: vi.fn((table: string) => {
        if (table === "app_settings") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn(async () => ({
              data: { value: { enabled: true, dailyLimit: 1 } },
              error: null,
            })),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            limit: vi.fn(async () => ({ data: [], error: null })),
          }),
        };
      }),
    } as unknown as Parameters<typeof runAutomatedClinicDiscovery>[0];

    const strictWorkersFetch = function (this: unknown) {
      if (this !== undefined && this !== globalThis) {
        throw new TypeError("Illegal invocation: function called with incorrect `this` reference.");
      }
      return Promise.resolve(new Response(JSON.stringify({ places: [] }), { status: 200 }));
    } as unknown as typeof fetch;

    const result = await runAutomatedClinicDiscovery(db, {
      apiKey: "test-key",
      dryRun: true,
      fetchImpl: strictWorkersFetch,
    });
    expect(result.ok).toBe(true);
    expect(result.summary.dryRun).toBe(true);
  });

  it("queries Places by DISTANCE with excludedTypes and skips multi-branch chains sharing a website domain", async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    const db = {
      from: vi.fn((table: string) => {
        if (table === "app_settings") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn(async () => ({
              data: { value: { enabled: true, dailyLimit: 5 } },
              error: null,
            })),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            limit: vi.fn(async () => ({ data: [], error: null })),
          }),
        };
      }),
    } as unknown as Parameters<typeof runAutomatedClinicDiscovery>[0];

    const placesPayload = {
      places: [
        {
          id: "chain-branch-1",
          displayName: { text: "Regional Smile Chain - Kondapur" },
          internationalPhoneNumber: "+91 98765 44441",
          websiteUri: "https://regionalsmilechain.in/kondapur",
          rating: 4.7,
          userRatingCount: 90,
        },
        {
          id: "chain-branch-2",
          displayName: { text: "Regional Smile Chain - Gachibowli" },
          internationalPhoneNumber: "+91 98765 44442",
          websiteUri: "https://www.regionalsmilechain.in/gachibowli",
          rating: 4.8,
          userRatingCount: 110,
        },
        {
          id: "diag-1",
          displayName: { text: "Vijaya Diagnostic Centre - Kondapur" },
          internationalPhoneNumber: "+91 98765 44443",
          rating: 4.5,
          userRatingCount: 400,
        },
        {
          id: "indie-1",
          displayName: { text: "Dr. Kavya ENT Clinic" },
          internationalPhoneNumber: "+91 98765 44444",
          websiteUri: "https://practo.com/hyderabad/clinic/dr-kavya-ent",
          rating: 4.8,
          userRatingCount: 65,
          primaryType: "medical_clinic",
        },
      ],
    };

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes("places.googleapis.com")) {
        if (typeof init?.body === "string") {
          capturedBodies.push(JSON.parse(init.body) as Record<string, unknown>);
        }
        return new Response(
          JSON.stringify(capturedBodies.length === 1 ? placesPayload : { places: [] }),
          { status: 200 },
        );
      }
      return new Response("", { status: 200 });
    }) as unknown as typeof fetch;

    const result = await runAutomatedClinicDiscovery(db, {
      apiKey: "test-key",
      dryRun: true,
      fetchImpl: fetchMock,
    });

    expect(capturedBodies[0]?.["rankPreference"]).toBe("DISTANCE");
    expect(capturedBodies[0]?.["excludedTypes"]).toEqual(
      expect.arrayContaining(["medical_lab", "hospital", "pharmacy"]),
    );
    expect(result.summary.addedClinics.map((c) => c.name)).toEqual(["Dr. Kavya ENT Clinic"]);
    expect(result.summary.skippedCount).toBe(3);
  });

  it("searches Google Places by text on demand and onboards a selected clinic with website doctors and CRM notes", async () => {
    const insertedClinics: Array<Record<string, unknown>> = [];
    const db = {
      from: vi.fn((table: string) => {
        if (table === "clinics") {
          return {
            select: vi.fn().mockReturnValue({
              limit: vi.fn(async () => ({
                data: [
                  {
                    id: "existing-1",
                    name: "Existing Dental",
                    phone: "+91 90000 00001",
                    test_code: "EXISTING",
                    call_settings: { google_place_id: "place-existing" },
                  },
                ],
                error: null,
              })),
            }),
            insert: vi.fn((row: Record<string, unknown>) => {
              insertedClinics.push(row);
              return {
                select: vi.fn().mockReturnThis(),
                single: vi.fn(async () => ({
                  data: { id: "clinic-ajs-1" },
                  error: null,
                })),
              };
            }),
          };
        }
        return {
          insert: vi.fn(() => ({
            select: vi.fn().mockReturnThis(),
            single: vi.fn(async () => ({ data: { id: `${table}-1` }, error: null })),
          })),
        };
      }),
    } as unknown as Parameters<typeof searchClinicCandidatesByText>[0];

    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes("places:searchText")) {
        return new Response(
          JSON.stringify({
            places: [
              {
                id: "place-ajs",
                displayName: { text: "AJ's Woman & Child Clinic | Kondapur, Hyderabad" },
                formattedAddress: "4th Floor, Loukya Heights, Kondapur, Hyderabad, Telangana 500084",
                internationalPhoneNumber: "+91 81868 07795",
                websiteUri: "https://drjasminrath.com/",
                googleMapsUri: "https://maps.google.com/?cid=ajs",
                rating: 4.6,
                userRatingCount: 301,
                primaryTypeDisplayName: { text: "Medical Clinic" },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (target.includes("drjasminrath.com")) {
        return new Response(
          `<html><head><meta name="description" content="Women and child care by Dr. Jasmin Rath and Dr. Avash Pani in Kondapur."></head><body><p>Dr. Jasmin Rath &amp; Dr. Avash Pani. Fee ₹700. jasminrath@gmail.com</p></body></html>`,
          { status: 200 },
        );
      }
      return new Response("", { status: 200 });
    }) as unknown as typeof fetch;

    const candidates = await searchClinicCandidatesByText(db, {
      query: "AJ's Woman & Child Clinic Kondapur",
      apiKey: "test-key",
      fetchImpl: fetchMock,
    });

    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.name).toBe("AJ's Woman & Child Clinic");
    expect(candidates[0]?.alreadyOnboarded).toBe(false);

    const onboarded = await onboardClinicFromPlace(db, {
      place: candidates[0]!.place,
      ownerUserId: "admin-1",
      siteOrigin: "https://conversationalaistudio.online",
      crm: {
        stage: "contacted",
        notes: [
          {
            id: "n1",
            text: "Personal outreach",
            created_at: "2026-12-11T00:00:00Z",
            source: "typed",
          },
        ],
      },
      fetchImpl: fetchMock,
    });

    expect(onboarded.ok).toBe(true);
    expect(onboarded.alreadyExisted).toBe(false);
    expect(onboarded.name).toBe("AJ's Woman & Child Clinic");
    expect(onboarded.doctorsCount).toBe(2);
    expect(onboarded.bookingUrl).toContain(
      "https://conversationalaistudio.online/c/ajs-woman-child-clinic-",
    );
    expect(onboarded.whatsappOutreachUrl).toMatch(/^https:\/\/wa\.me\/918186807795\?text=/);
    expect(insertedClinics).toHaveLength(1);
    expect(insertedClinics[0]?.["email"]).toBe("jasminrath@gmail.com");
    const savedCrm = (insertedClinics[0]?.["call_settings"] as { crm?: { stage?: string } })?.crm;
    expect(savedCrm?.stage).toBe("contacted");
  });
});
