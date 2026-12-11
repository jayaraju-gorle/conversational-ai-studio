import { describe, expect, it } from "vitest";
import {
  buildClaimApprovalHandover,
  emailMatchesClinicWebsite,
  mergeClinicClaim,
  phoneMatchesClinicListing,
  readClinicClaim,
} from "./clinic-claim";
import {
  DEFAULT_DAILY_DISCOVERY_LIMIT,
  DEFAULT_DISCOVERY_HUBS,
  parseDiscoveryState,
} from "./clinic-discovery-config";

describe("clinic-claim helpers", () => {
  it("defaults missing claim metadata to unclaimed and merges without clobbering other call_settings", () => {
    expect(readClinicClaim(null)).toEqual({ status: "unclaimed" });
    const existing = { google_place_id: "place-123", crm: { stage: "new" } };
    const merged = mergeClinicClaim(existing, {
      status: "pending",
      pending: {
        id: "req-1",
        claimant_name: "Dr. Meera",
        role: "Owner",
        email: "dr@hanvidental.com",
        phone: "+91 99596 39696",
        note: "Official owner",
        request_type: "claim",
        submitted_at: "2026-12-10T08:00:00Z",
        phone_matches_listing: true,
        email_matches_website: true,
      },
    });
    expect(merged["google_place_id"]).toBe("place-123");
    expect(merged["crm"]).toEqual({ stage: "new" });
    const read = readClinicClaim(merged);
    expect(read.status).toBe("pending");
    expect(read.pending?.claimant_name).toBe("Dr. Meera");

    const phoneOnly = mergeClinicClaim(existing, {
      status: "pending",
      pending: {
        id: "req-2",
        claimant_name: "Dr. Shrikant",
        role: "Owner / Doctor",
        email: "",
        phone: "+91 96768 72791",
        note: "",
        request_type: "claim",
        submitted_at: "2026-12-10T09:00:00Z",
        phone_matches_listing: true,
        email_matches_website: false,
      },
    });
    const readPhoneOnly = readClinicClaim(phoneOnly);
    expect(readPhoneOnly.status).toBe("pending");
    expect(readPhoneOnly.pending?.phone).toBe("+91 96768 72791");
    expect(readPhoneOnly.pending?.email).toBe("");
  });

  it("matches Indian/international clinic phones by normalized digits", () => {
    expect(phoneMatchesClinicListing("9959639696", "+91 99596 39696")).toBe(true);
    expect(phoneMatchesClinicListing("099596-39696", "+91 99596 39696")).toBe(true);
    expect(phoneMatchesClinicListing("+91 91111 22222", "+91 99596 39696")).toBe(false);
  });

  it("matches non-generic clinic website domains and ignores gmail/yahoo", () => {
    expect(
      emailMatchesClinicWebsite(
        "dr@hanvidental.com",
        "Hanvi Dental. Website: https://www.hanvidental.com/contact",
      ),
    ).toBe(true);
    expect(
      emailMatchesClinicWebsite("hanvidental@gmail.com", "https://www.hanvidental.com"),
    ).toBe(false);
    expect(
      emailMatchesClinicWebsite("someone@otherclinic.com", "https://www.hanvidental.com"),
    ).toBe(false);
  });

  it("builds a complete WhatsApp handover link with admin and staff portal URLs", () => {
    const handover = buildClaimApprovalHandover({
      clinicName: "Hanvi Dental",
      claimantName: "Dr. Hanvi",
      shortCode: "HANVI",
      adminPortalUrl: "https://conversationalaistudio.online/portal/tok?admin=sig",
      staffPortalUrl: "https://conversationalaistudio.online/portal/tok",
      claimantPhone: "+91 99596 39696",
    });
    expect(handover.bookingUrl).toBe("https://conversationalaistudio.online/c/hanvi-dental-hanvi");
    expect(handover.message).toContain("Admin Portal");
    expect(handover.message).toContain("https://conversationalaistudio.online/portal/tok?admin=sig");
    expect(handover.whatsappHref).toMatch(/^https:\/\/wa\.me\/919959639696\?text=/);
  });
});

describe("parseDiscoveryState", () => {
  it("provides Hyderabad + India hubs and 10/day limit by default", () => {
    const state = parseDiscoveryState(null);
    expect(state.enabled).toBe(true);
    expect(state.dailyLimit).toBe(DEFAULT_DAILY_DISCOVERY_LIMIT);
    expect(state.hubs).toEqual(DEFAULT_DISCOVERY_HUBS);
    expect(state.hubs[0]?.label).toBe("Kondapur, Hyderabad");
    expect(state.hubs.some((h) => h.label.includes("Bengaluru"))).toBe(true);
    expect(state.hubs.some((h) => h.label.includes("Mumbai"))).toBe(true);
  });

  it("clamps invalid daily limits and cursor bounds safely", () => {
    const state = parseDiscoveryState({
      enabled: false,
      dailyLimit: 999,
      currentHubIndex: 500,
      currentRadiusIndex: -4,
      totalAddedAllTime: 40,
    });
    expect(state.enabled).toBe(false);
    expect(state.dailyLimit).toBe(25);
    expect(state.currentHubIndex).toBe(DEFAULT_DISCOVERY_HUBS.length - 1);
    expect(state.currentRadiusIndex).toBe(0);
    expect(state.totalAddedAllTime).toBe(40);
  });
});
