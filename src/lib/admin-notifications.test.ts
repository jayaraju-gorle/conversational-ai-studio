import { describe, expect, it } from "vitest";
import {
  buildAdminNotificationsSummary,
  extractActionableLeads,
  formatRelativeAge,
  isLeadAwaitingAction,
  leadStatusToStage,
  resolveInboundLeadStage,
  stageToLeadStatus,
  type ActionableLeadItem,
} from "@/lib/admin-notifications";
import { mergeClinicPilot } from "@/lib/pilot-setup";

function makeLead(overrides: Partial<ActionableLeadItem> = {}): ActionableLeadItem {
  return {
    id: "lead-1",
    name: "Dr. Meera",
    email: "meera@clinic.in",
    phone: "+91 9876543210",
    company: "Meera Dental",
    interest: "Need manual help setting up WhatsApp booking",
    status: "new",
    created_at: "2026-12-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("admin-notifications helpers", () => {
  it("resolves inbound lead stage from CRM meta or falls back to leads.status", () => {
    expect(resolveInboundLeadStage("new", null)).toBe("new");
    expect(resolveInboundLeadStage("contacted", null)).toBe("contacted");
    expect(resolveInboundLeadStage("closed", null)).toBe("paused");
    expect(
      resolveInboundLeadStage("new", {
        stage: "demo_sent",
        notes: [],
      }),
    ).toBe("demo_sent");
  });

  it("maps CRM stage to leads.status and back while preserving advanced stages", () => {
    expect(stageToLeadStatus("new")).toBe("new");
    expect(stageToLeadStatus("contacted")).toBe("contacted");
    expect(stageToLeadStatus("demo_sent")).toBe("contacted");
    expect(stageToLeadStatus("pilot_live")).toBe("contacted");
    expect(stageToLeadStatus("active")).toBe("contacted");
    expect(stageToLeadStatus("paused")).toBe("closed");

    expect(leadStatusToStage("new", "contacted")).toBe("new");
    expect(leadStatusToStage("closed", "new")).toBe("paused");
    expect(leadStatusToStage("contacted", "new")).toBe("contacted");
    expect(leadStatusToStage("contacted", "pilot_live")).toBe("pilot_live");
  });

  it("excludes leads already worked in Businesses CRM even if leads.status is still new", () => {
    const newLead = makeLead({ id: "lead-new", status: "new" });
    const crmWorkedLead = makeLead({ id: "lead-crm-worked", status: "new" });
    const contactedLead = makeLead({ id: "lead-contacted", status: "contacted" });
    const metaMap = {
      "lead-crm-worked": { stage: "contacted" as const, notes: [] },
      "lead-new": { stage: "new" as const, notes: [] },
    };

    expect(isLeadAwaitingAction(newLead, metaMap)).toBe(true);
    expect(isLeadAwaitingAction(crmWorkedLead, metaMap)).toBe(false);
    expect(isLeadAwaitingAction(contactedLead, metaMap)).toBe(false);

    const actionable = extractActionableLeads([crmWorkedLead, contactedLead, newLead], metaMap);
    expect(actionable.map((l) => l.id)).toEqual(["lead-new"]);
  });

  it("builds combined super admin summary across self-serve pilot approvals and new leads", () => {
    const pendingPilotSettings = mergeClinicPilot(
      {},
      {
        status: "pending_approval",
        submitted_by_name: "Dr. Arjun",
        submitted_by_role: "Owner",
        submitted_by_email: "arjun@careclinic.in",
        submitted_by_phone: "+91 9000011111",
        submitted_at: "2026-12-20T12:00:00.000Z",
      },
    );
    const approvedPilotSettings = mergeClinicPilot(
      {},
      {
        status: "approved",
        submitted_by_name: "Dr. Kavya",
        submitted_by_role: "Owner",
        submitted_by_email: "kavya@dental.in",
        submitted_by_phone: "+91 9000022222",
        submitted_at: "2026-12-19T12:00:00.000Z",
      },
    );

    const summary = buildAdminNotificationsSummary({
      clinics: [
        {
          id: "c-pending",
          name: "Care Clinic",
          phone: "+91 9000011111",
          address: "Jubilee Hills",
          test_code: "CARE1",
          call_settings: pendingPilotSettings,
        },
        {
          id: "c-approved",
          name: "Kavya Dental",
          phone: "+91 9000022222",
          address: "Madhapur",
          test_code: "KAVYA",
          call_settings: approvedPilotSettings,
        },
        {
          id: "c-legacy",
          name: "Legacy Clinic",
          phone: "+91 9000033333",
          address: "Gachibowli",
          test_code: "LEG1",
          call_settings: {},
        },
      ],
      leads: [
        makeLead({ id: "l-old", created_at: "2026-12-19T08:00:00.000Z" }),
        makeLead({ id: "l-new", created_at: "2026-12-20T14:00:00.000Z" }),
        makeLead({ id: "l-done", status: "closed", created_at: "2026-12-20T15:00:00.000Z" }),
      ],
    });

    expect(summary.pendingPilotsCount).toBe(1);
    expect(summary.newLeadsCount).toBe(2);
    expect(summary.totalCount).toBe(3);
    expect(summary.pendingPilots[0]?.clinicId).toBe("c-pending");
    expect(summary.newLeads.map((l) => l.id)).toEqual(["l-new", "l-old"]);
  });

  it("formats compact relative ages cleanly", () => {
    const now = Date.parse("2026-12-20T12:00:00.000Z");
    expect(formatRelativeAge("2026-12-20T11:59:40.000Z", now)).toBe("Just now");
    expect(formatRelativeAge("2026-12-20T11:45:00.000Z", now)).toBe("15m ago");
    expect(formatRelativeAge("2026-12-20T09:00:00.000Z", now)).toBe("3h ago");
    expect(formatRelativeAge("2026-12-18T12:00:00.000Z", now)).toBe("2d ago");
    expect(formatRelativeAge("not-a-date", now)).toBe("");
  });
});
