import { describe, expect, it } from "vitest";
import {
  aggregateClinicAppointments,
  buildCallHref,
  buildWhatsAppReachUrl,
  findPhoneMatches,
  mergeClinicCrm,
  parseCallTrackerText,
  parseManualProspects,
  readClinicCrm,
} from "@/lib/business-crm";

describe("business-crm helpers", () => {
  it("reads default CRM state when call_settings has no crm key", () => {
    expect(readClinicCrm(null)).toEqual({ stage: "new", notes: [] });
    expect(readClinicCrm({ enabled: true })).toEqual({ stage: "new", notes: [] });
  });

  it("merges CRM data into call_settings without clobbering existing fields", () => {
    const merged = mergeClinicCrm(
      { enabled: true, last_updated_by: "Clinic Admin" },
      {
        stage: "demo_sent",
        contact_name: "Dr. Rao",
        next_follow_up: "2026-12-05",
        last_contacted_at: "2026-11-29T10:00:00.000Z",
        notes: [
          {
            id: "n1",
            text: "Shared demo link on WhatsApp",
            source: "voice",
            created_at: "2026-11-29T10:05:00.000Z",
          },
        ],
      },
    );

    expect(merged["enabled"]).toBe(true);
    expect(merged["last_updated_by"]).toBe("Clinic Admin");
    expect(readClinicCrm(merged)).toEqual({
      stage: "demo_sent",
      contact_name: "Dr. Rao",
      next_follow_up: "2026-12-05",
      last_contacted_at: "2026-11-29T10:00:00.000Z",
      notes: [
        {
          id: "n1",
          text: "Shared demo link on WhatsApp",
          source: "voice",
          created_at: "2026-11-29T10:05:00.000Z",
        },
      ],
    });
  });

  it("builds direct WhatsApp and tel links cleanly with elaborative outreach copy", () => {
    const clinicWa = buildWhatsAppReachUrl("98765 43210", "Hanvi Dental", { shortCode: "HANVI" });
    expect(clinicWa).toContain("https://wa.me/919876543210?text=");
    const decodedClinicMsg = decodeURIComponent(clinicWa!.split("?text=")[1]!);
    expect(decodedClinicMsg).toContain(
      "https://conversationalaistudio.online/c/hanvi-dental-hanvi",
    );
    expect(decodedClinicMsg).toContain("TRY%20HANVI");
    expect(decodedClinicMsg).toContain("Jayaraju Gorle");
    expect(decodedClinicMsg).toContain("free 1-month pilot");

    const prospectWa = buildWhatsAppReachUrl("+91 98765-43210", "Apex Dental");
    expect(prospectWa).toContain("https://wa.me/919876543210?text=");
    const decodedProspectMsg = decodeURIComponent(prospectWa!.split("?text=")[1]!);
    expect(decodedProspectMsg).toContain("https://conversationalaistudio.online/web-agent");
    expect(decodedProspectMsg).toContain("Jayaraju Gorle");

    expect(buildWhatsAppReachUrl("", "Hanvi Dental")).toBeNull();

    expect(buildCallHref("+91 98765 43210")).toBe("tel:+919876543210");
    expect(buildCallHref("123")).toBeNull();
  });

  it("classifies clinic appointment activity across active, recent, and quiet", () => {
    const now = Date.parse("2026-11-29T12:00:00.000Z");
    const stats = aggregateClinicAppointments(
      [
        // Clinic A: 1 booking 2 days ago => active
        { clinic_id: "clinic-a", created_at: "2026-11-27T10:00:00.000Z", status: "confirmed" },
        { clinic_id: "clinic-a", created_at: "2026-11-15T10:00:00.000Z", status: "new" },
        // Clinic B: 1 booking 15 days ago => recent
        { clinic_id: "clinic-b", created_at: "2026-11-14T10:00:00.000Z", status: "confirmed" },
        // Clinic C: 1 booking 45 days ago => quiet
        { clinic_id: "clinic-c", created_at: "2026-10-15T10:00:00.000Z", status: "confirmed" },
      ],
      now,
    );

    expect(stats["clinic-a"]?.level).toBe("active");
    expect(stats["clinic-a"]?.last7Days).toBe(1);
    expect(stats["clinic-a"]?.total).toBe(2);
    expect(stats["clinic-a"]?.confirmed).toBe(1);

    expect(stats["clinic-b"]?.level).toBe("recent");
    expect(stats["clinic-b"]?.last30Days).toBe(1);

    expect(stats["clinic-c"]?.level).toBe("quiet");
    expect(stats["clinic-c"]?.total).toBe(1);
  });

  it("parses manual prospective leads safely and ignores invalid entries", () => {
    const parsed = parseManualProspects([
      {
        id: "p1",
        business_name: "Apex Dental",
        phone: "9876543210",
        stage: "contacted",
        notes: [
          {
            id: "n1",
            text: "Spoke to front desk",
            source: "voice",
            created_at: "2026-11-29T09:00:00.000Z",
          },
        ],
        created_at: "2026-11-29T08:00:00.000Z",
        updated_at: "2026-11-29T09:00:00.000Z",
      },
      { id: "bad", business_name: "   " },
    ]);

    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.business_name).toBe("Apex Dental");
    expect(parsed[0]?.stage).toBe("contacted");
    expect(parsed[0]?.notes[0]?.source).toBe("voice");
  });

  it("parses pipe-separated call tracker rows with stages, contacts, dates, and follow-ups", () => {
    const raw = `
Date | Clinic / Contact | Phone Number | Call Time | Outcome / Notes | Next Step
19 Nov | Hanvi Dental Clinic - Dr. Sandeep | +91 99596 39696 | 2m 8s | Interested, demo done. Silence after GBP update mentioned. | Contact on phone again
19 Nov | Idea Clinics | 080081 66166 | 1m 44s | **NOT INTERESTED - DO NOT CALL** | ❌ Remove
**18 Nov** | **Sun Dental - Dr. Sujatha** | **098664 11877** | **52s** | **Son's wedding, busy. Call after a month.** | **Follow up in Dec**
`;
    const entries = parseCallTrackerText(raw, 2026);
    expect(entries).toHaveLength(3);

    expect(entries[0]).toMatchObject({
      business_name: "Hanvi Dental Clinic",
      contact_name: "Dr. Sandeep",
      phone: "+91 99596 39696",
      stage: "demo_sent",
      last_contacted_at: "2026-11-19T12:00:00.000Z",
      isDoNotCall: false,
    });

    expect(entries[1]).toMatchObject({
      business_name: "Idea Clinics",
      stage: "paused",
      isDoNotCall: true,
    });

    expect(entries[2]).toMatchObject({
      business_name: "Sun Dental",
      contact_name: "Dr. Sujatha",
      stage: "contacted",
      last_contacted_at: "2026-11-18T12:00:00.000Z",
      next_follow_up: "2026-12-18",
    });
  });

  it("matches phone numbers across formats and flags contacted vs Do-Not-Call vs new", () => {
    const records = [
      {
        kind: "clinic" as const,
        id: "c1",
        businessName: "Hanvi's Kondapur Dental Hospital",
        contactName: "Dr. Sandeep",
        phone: "+91 99596 39696",
        shortCode: "HANVI",
        stage: "demo_sent" as const,
        lastContactedAt: "2026-11-19T12:00:00.000Z",
        notes: [
          {
            id: "n1",
            text: "Demo done",
            source: "typed" as const,
            created_at: "2026-11-19T12:00:00.000Z",
          },
        ],
      },
      {
        kind: "manual_prospect" as const,
        id: "p1",
        businessName: "Idea Clinics",
        phone: "080081 66166",
        stage: "paused" as const,
        lastContactedAt: "2026-11-19T12:00:00.000Z",
        notes: [
          {
            id: "n2",
            text: "NOT INTERESTED - DO NOT CALL",
            source: "typed" as const,
            created_at: "2026-11-19T12:00:00.000Z",
          },
        ],
      },
    ];

    // Matches with leading 0 or raw 10 digits
    const hanviMatches = findPhoneMatches("09959639696", records);
    expect(hanviMatches).toHaveLength(1);
    expect(hanviMatches[0]).toMatchObject({
      businessName: "Hanvi's Kondapur Dental Hospital",
      wasContacted: true,
      isDoNotCall: false,
    });

    // Flags Do-Not-Call / paused
    const ideaMatches = findPhoneMatches("+91 80081 66166", records);
    expect(ideaMatches).toHaveLength(1);
    expect(ideaMatches[0]).toMatchObject({
      businessName: "Idea Clinics",
      wasContacted: true,
      isDoNotCall: true,
    });

    // Returns empty array for brand new number
    expect(findPhoneMatches("98480 12345", records)).toEqual([]);
  });
});
