import { describe, expect, it } from "vitest";
import {
  buildPilotApprovalHandover,
  extractPendingPilots,
  isPilotActive,
  mergeClinicPilot,
  readClinicPilot,
} from "./pilot-setup";

describe("pilot-setup helpers", () => {
  it("treats legacy clinics without pilot metadata as active", () => {
    expect(readClinicPilot(null)).toBeNull();
    expect(readClinicPilot({})).toBeNull();
    expect(isPilotActive(null)).toBe(true);
    expect(isPilotActive({ crm: { stage: "pilot_live" } })).toBe(true);
  });

  it("blocks pending_approval and rejected pilots while allowing approved pilots", () => {
    const pendingSettings = mergeClinicPilot(
      { crm: { stage: "new" } },
      {
        status: "pending_approval",
        submitted_by_name: "Dr. Rao",
        submitted_by_role: "Owner",
        submitted_by_email: "rao@clinic.in",
        submitted_by_phone: "+91 98765 43210",
        submitted_at: "2026-12-18T10:00:00Z",
      },
    );
    expect(isPilotActive(pendingSettings)).toBe(false);
    expect(pendingSettings["crm"]).toEqual({ stage: "new" });

    const rejectedSettings = mergeClinicPilot(pendingSettings, {
      ...readClinicPilot(pendingSettings)!,
      status: "rejected",
      rejection_reason: "Duplicate clinic",
    });
    expect(isPilotActive(rejectedSettings)).toBe(false);
    expect(readClinicPilot(rejectedSettings)?.rejection_reason).toBe("Duplicate clinic");

    const approvedSettings = mergeClinicPilot(pendingSettings, {
      ...readClinicPilot(pendingSettings)!,
      status: "approved",
      reviewed_by: "admin@studio.com",
    });
    expect(isPilotActive(approvedSettings)).toBe(true);
    expect(readClinicPilot(approvedSettings)?.reviewed_by).toBe("admin@studio.com");
  });

  it("extracts only pending_approval pilots sorted newest first", () => {
    const list = extractPendingPilots([
      {
        id: "1",
        name: "Legacy Clinic",
        phone: "9999999999",
        address: "Hyderabad",
        test_code: "LEG",
        call_settings: {},
      },
      {
        id: "2",
        name: "Older Pilot",
        phone: "9999999991",
        address: "Hyderabad",
        test_code: "OLD",
        call_settings: {
          pilot: {
            status: "pending_approval",
            submitted_by_name: "Dr. A",
            submitted_by_role: "Owner",
            submitted_by_email: "a@clinic.in",
            submitted_by_phone: "9999999991",
            submitted_at: "2026-12-18T08:00:00Z",
          },
        },
      },
      {
        id: "3",
        name: "Newer Pilot",
        phone: "9999999992",
        address: "Hyderabad",
        test_code: "NEW",
        call_settings: {
          pilot: {
            status: "pending_approval",
            submitted_by_name: "Dr. B",
            submitted_by_role: "Manager",
            submitted_by_email: "b@clinic.in",
            submitted_by_phone: "9999999992",
            submitted_at: "2026-12-18T11:00:00Z",
          },
        },
      },
      {
        id: "4",
        name: "Approved Pilot",
        phone: "9999999993",
        address: "Hyderabad",
        test_code: "APP",
        call_settings: {
          pilot: {
            status: "approved",
            submitted_by_name: "Dr. C",
            submitted_by_role: "Owner",
            submitted_by_email: "c@clinic.in",
            submitted_by_phone: "9999999993",
            submitted_at: "2026-12-18T12:00:00Z",
          },
        },
      },
    ]);
    expect(list.map((i) => i.clinicId)).toEqual(["3", "2"]);
  });

  it("builds a complete WhatsApp approval handover with live booking and portal links", () => {
    const handover = buildPilotApprovalHandover({
      clinicName: "Sunrise Family Clinic",
      contactName: "Dr. Meera",
      shortCode: "SUNRISE",
      adminPortalUrl: "https://conversationalaistudio.online/portal/tok?admin=key",
      staffPortalUrl: "https://conversationalaistudio.online/portal/tok",
      contactPhone: "+91 98765 43210",
    });

    expect(handover.bookingUrl).toContain("/c/sunrise-family-clinic-sunrise");
    expect(handover.whatsappTryUrl).toContain("TRY%20SUNRISE");
    expect(handover.whatsappHref).toContain("https://wa.me/919876543210?text=");
    expect(handover.message).toContain("Sunrise Family Clinic");
  });
});
