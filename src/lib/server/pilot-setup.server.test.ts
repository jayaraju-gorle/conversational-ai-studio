import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultHours } from "@/lib/clinic";
import { resolveTrial } from "./clinic-mode.server";
import { approvePilotSetup, rejectPilotSetup, submitPilotSetup } from "./pilot-setup.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("pilot setup server workflow", () => {
  const clinicId = "22222222-2222-4222-8222-222222222222";
  const portalToken = "b".repeat(64);
  const ownerId = "33333333-3333-4333-8333-333333333333";

  it("creates a ready portal with pending_approval status on self-serve submission", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-signing-secret");
    const insertedClinics: Array<Record<string, unknown>> = [];

    const db = {
      from: vi.fn((table: string) => {
        if (table === "user_roles") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn(async () => ({ data: { user_id: ownerId }, error: null })),
          };
        }
        if (table === "knowledge_bases") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(async () => ({ data: { id: "kb-1" }, error: null })),
              })),
            })),
          };
        }
        if (table === "custom_scenarios") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(async () => ({ data: { id: "sc-1" }, error: null })),
              })),
            })),
          };
        }
        if (table === "clinics") {
          return {
            select: vi.fn(() => ({
              limit: vi.fn(async () => ({ data: [{ test_code: "AURA" }], error: null })),
            })),
            insert: vi.fn((payload: Record<string, unknown>) => {
              insertedClinics.push(payload);
              return {
                select: vi.fn(() => ({
                  single: vi.fn(async () => ({
                    data: {
                      id: clinicId,
                      portal_token: portalToken,
                      test_code: String(payload["test_code"] ?? "SUNRISE"),
                    },
                    error: null,
                  })),
                })),
              };
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    } as unknown as Parameters<typeof submitPilotSetup>[0];

    const res = await submitPilotSetup(db, {
      contactName: "Dr. Meera Patel",
      contactRole: "Chief Doctor",
      contactEmail: "meera@sunriseclinic.in",
      contactPhone: "+91 98765 43210",
      clinic: {
        name: "Sunrise Family Clinic",
        phone: "+91 98765 43210",
        emergency_phone: "",
        email: "info@sunriseclinic.in",
        address: "Kondapur, Hyderabad",
        map_url: "",
        hours: defaultHours(),
        doctors: [
          {
            name: "Dr. Meera Patel",
            specialty: "Pediatrics",
            days: "Mon-Sat 10 AM - 6 PM",
            fee: "₹600",
          },
        ],
        insurance: "",
        notes: "",
      },
      siteOrigin: "https://staging.conversationalaistudio.online",
    });

    expect(res.ok).toBe(true);
    expect(res.pilotStatus).toBe("pending_approval");
    expect(res.adminPortalUrl).toContain(`/portal/${portalToken}?admin=`);
    expect(res.staffPortalUrl).toBe(
      `https://staging.conversationalaistudio.online/portal/${portalToken}`,
    );

    expect(insertedClinics).toHaveLength(1);
    const savedSettings = insertedClinics[0]!["call_settings"] as {
      pilot: Record<string, unknown>;
      source: string;
    };
    expect(savedSettings.source).toBe("self_serve_pilot");
    expect(savedSettings.pilot["status"]).toBe("pending_approval");
    expect(savedSettings.pilot["submitted_by_email"]).toBe("meera@sunriseclinic.in");
  });

  it("blocks pending pilots in resolveTrial with a zero-cost notice instead of opening an LLM session", async () => {
    const pendingRow = {
      id: clinicId,
      name: "Sunrise Family Clinic",
      phone: "+91 98765 43210",
      emergency_phone: "",
      email: "info@sunriseclinic.in",
      address: "Kondapur, Hyderabad",
      map_url: "",
      hours: defaultHours(),
      doctors: [{ name: "Dr. Meera Patel", specialty: "Pediatrics", days: "Mon-Sat", fee: "₹600" }],
      insurance: "",
      notes: "",
      test_code: "SUNRISE",
      call_settings: {
        pilot: {
          status: "pending_approval",
          submitted_by_name: "Dr. Meera",
          submitted_by_role: "Owner",
          submitted_by_email: "meera@sunriseclinic.in",
          submitted_by_phone: "+91 98765 43210",
          submitted_at: "2026-12-18T10:00:00Z",
        },
      },
    };

    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: pendingRow, error: null })),
      })),
    } as unknown as Parameters<typeof resolveTrial>[0];

    const res = await resolveTrial(
      db,
      [{ id: "m1", role: "user", parts: [{ type: "text", text: "What are your timings?" }] }],
      "Website",
      undefined,
      clinicId,
    );

    expect(res.session).toBeNull();
    expect(res.notice).toMatch(/pending approval/i);
  });

  it("approves and rejects a pending pilot from super admin side", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-signing-secret");
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const clinicRow = {
      id: clinicId,
      name: "Sunrise Family Clinic",
      phone: "+91 98765 43210",
      test_code: "SUNRISE",
      portal_token: portalToken,
      call_settings: {
        pilot: {
          status: "pending_approval",
          submitted_by_name: "Dr. Meera Patel",
          submitted_by_role: "Owner",
          submitted_by_email: "meera@sunriseclinic.in",
          submitted_by_phone: "+91 98765 43210",
          submitted_at: "2026-12-18T10:00:00Z",
        },
        crm: { stage: "new", notes: [] },
      },
    };

    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: clinicRow, error: null })),
        update: vi.fn((payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          return { eq: vi.fn(async () => ({ error: null })) };
        }),
      })),
    } as unknown as Parameters<typeof approvePilotSetup>[0];

    const approved = await approvePilotSetup(db, {
      clinicId,
      reviewerLabel: "superadmin@studio.com",
      siteOrigin: "https://conversationalaistudio.online",
      assignAdminRpc: async () => true,
    });

    expect(approved.ok).toBe(true);
    expect(approved.adminAccountAssigned).toBe(true);
    expect(approved.bookingUrl).toContain("/c/sunrise-family-clinic-sunrise");
    const savedApproved = updatedPayloads[0]!["call_settings"] as {
      pilot: { status: string; reviewed_by: string };
      crm: { stage: string };
    };
    expect(savedApproved.pilot.status).toBe("approved");
    expect(savedApproved.pilot.reviewed_by).toBe("superadmin@studio.com");
    expect(savedApproved.crm.stage).toBe("pilot_live");

    const rejected = await rejectPilotSetup(db, {
      clinicId,
      reviewerLabel: "superadmin@studio.com",
      reason: "Test spam submission",
    });
    expect(rejected.ok).toBe(true);
    const savedRejected = updatedPayloads[1]!["call_settings"] as {
      pilot: { status: string; rejection_reason: string };
    };
    expect(savedRejected.pilot.status).toBe("rejected");
    expect(savedRejected.pilot.rejection_reason).toBe("Test spam submission");
  });
});
