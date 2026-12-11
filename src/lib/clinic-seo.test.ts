import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildClinicSeoMeta,
  extractClinicExternalWebsite,
  extractClinicPrimarySpecialty,
  isClinicIndexable,
  parseClinicAddressParts,
} from "./clinic-seo";

const mocks = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: async () => ({ data: mocks.rows, error: null }),
        }),
      }),
    }),
  },
}));

describe("clinic-seo helpers", () => {
  afterEach(() => {
    mocks.rows = [];
    vi.unstubAllEnvs();
  });

  it("parses Indian clinic addresses into area, city, region, and postalCode", () => {
    expect(
      parseClinicAddressParts(
        "Plot No 1474, Sy 78-93, Kondapur, Golden Tulip Estate, Hyderabad, Telangana 500084",
      ),
    ).toEqual({
      area: "Kondapur",
      city: "Hyderabad",
      region: "Telangana",
      postalCode: "500084",
      locationTag: "Kondapur, Hyderabad",
    });
  });

  it("extracts external website URLs while ignoring conversationalaistudio.online", () => {
    expect(
      extractClinicExternalWebsite(
        "Visit https://conversationalaistudio.online/c/demo or http://www.thespinesure.com/ for info.",
      ),
    ).toBe("http://www.thespinesure.com/");
    expect(extractClinicExternalWebsite("No website listed.")).toBeNull();
  });

  it("extracts clinic specialty from doctors first and falls back to name/notes", () => {
    expect(
      extractClinicPrimarySpecialty({
        name: "Shrikant Ega",
        notes: "Orthopedic and Spine Clinic",
        doctors: [{ name: "Dr. Shrikant Ega", specialty: "Orthopedic Surgeon", days: "", fee: "" }],
      }),
    ).toBe("Orthopedic Surgeon");

    expect(
      extractClinicPrimarySpecialty({
        name: "Hanvi's Kondapur Dental Hospital",
        notes: "",
        doctors: [],
      }),
    ).toBe("Dentistry");
  });

  it("enforces thin-stub quality gate for unclaimed auto-discovered clinics", () => {
    // Claimed clinic is always indexable.
    expect(
      isClinicIndexable({
        claimStatus: "claimed",
        callSettings: { google_place_id: "gp-1", source: "auto_discovery" },
        doctors: [],
        notes: "Please confirm consultation fees and doctor availability with the clinic front desk.",
      }),
    ).toBe(true);

    // Manually onboarded clinic without auto-discovery metadata stays indexable.
    expect(
      isClinicIndexable({
        claimStatus: "unclaimed",
        callSettings: {},
        doctors: [],
        notes: "Hanvi Dental Hospital Kondapur.",
      }),
    ).toBe(true);

    // Thin unclaimed auto-discovered stub should be noindex.
    expect(
      isClinicIndexable({
        claimStatus: "unclaimed",
        callSettings: { google_place_id: "gp-2", source: "auto_discovery" },
        doctors: [],
        notes:
          "Shrikant Ega (Doctor). Rated 4.9/5 (325 Google reviews). Website: http://www.thespinesure.com/ Please confirm consultation fees and doctor availability with the clinic front desk.",
      }),
    ).toBe(false);

    // Enriched unclaimed auto-discovered clinic with doctor specialty/fee is indexable.
    expect(
      isClinicIndexable({
        claimStatus: "unclaimed",
        callSettings: { google_place_id: "gp-3", source: "auto_discovery" },
        doctors: [{ name: "Dr. Kavya", specialty: "ENT", days: "Mon-Sat", fee: "₹600" }],
        notes:
          "Dr. Kavya ENT Clinic (ENT). Please confirm consultation fees and doctor availability with the clinic front desk.",
      }),
    ).toBe(true);
  });

  it("builds enriched title, h1, and clean description without duplicating location or leaking raw URLs", () => {
    const meta = buildClinicSeoMeta({
      name: "Shrikant Ega",
      address: "Plot No 1474, Kondapur, Hyderabad, Telangana 500084",
      doctors: [{ name: "Dr. Shrikant Ega", specialty: "Orthopedic Surgeon", days: "Mon-Sat", fee: "₹800" }],
      notes:
        "Shrikant Ega (Doctor). Rated 4.9/5 (325 Google reviews). Website: http://www.thespinesure.com/ Please confirm consultation fees and doctor availability with the clinic front desk.",
    });

    expect(meta.title).toContain("Shrikant Ega");
    expect(meta.title).toContain("Orthopedic Surgeon");
    expect(meta.title).toContain("Kondapur, Hyderabad");
    expect(meta.h1).toBe("Shrikant Ega (Kondapur, Hyderabad) — 24/7 appointment assistance.");
    expect(meta.description).not.toContain("http://");
    expect(meta.description.length).toBeLessThanOrEqual(158);
  });

  it("serves dynamic /llms.txt with participating clinics, /clinics directory, and product routes", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-role-key");
    mocks.rows = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Hanvi's Kondapur Dental Hospital",
        phone: "+91 99596 39696",
        address: "63B, Kondapur, Hyderabad, Telangana 500084",
        map_url: "",
        hours: [],
        doctors: [{ name: "Dental Team", specialty: "Dentistry", days: "Mon-Sun", fee: "₹500" }],
        insurance: "",
        notes: "Painless dental care.",
        test_code: "HANVI",
        call_settings: { claim: { status: "claimed" } },
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Thin Unclaimed Stub",
        phone: "+91 99999 00000",
        address: "Hyderabad",
        map_url: "",
        hours: [],
        doctors: [],
        insurance: "",
        notes:
          "Thin Unclaimed Stub (Doctor). Please confirm consultation fees and doctor availability with the clinic front desk.",
        test_code: "THIN1",
        call_settings: { google_place_id: "gp-thin", source: "auto_discovery", claim: { status: "unclaimed" } },
      },
    ];

    const { buildLlmsTxt } = await import("./server/ai-booking.server");
    const llms = await buildLlmsTxt("https://conversationalaistudio.online");

    expect(llms).toContain("https://conversationalaistudio.online/roi-calculator");
    expect(llms).toContain("https://conversationalaistudio.online/clinics");
    expect(llms).toContain("https://conversationalaistudio.online/integrations");
    expect(llms).toContain(
      "https://conversationalaistudio.online/c/hanvis-kondapur-dental-hospital-hanvi",
    );
    expect(llms).not.toContain("Thin Unclaimed Stub");
  });
});
