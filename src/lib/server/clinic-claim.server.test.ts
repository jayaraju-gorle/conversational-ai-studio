import { afterEach, describe, expect, it, vi } from "vitest";
import { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import {
  approveClinicClaim,
  rejectClinicClaim,
  submitClinicClaim,
} from "./clinic-claim.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("clinic claim server workflow", () => {
  const clinicId = "11111111-1111-4111-8111-111111111111";
  const portalToken = "a".repeat(64);

  it("submits a pending claim with phone & website domain verification signals and rejects Aura", async () => {
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const clinicRow = {
      id: clinicId,
      name: "Hanvi Dental",
      phone: "+91 99596 39696",
      test_code: "HANVI",
      notes: "Hanvi Dental. Website: https://hanvidental.com",
      call_settings: { source: "auto_discovery", claim: { status: "unclaimed" } },
    };

    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn((col: string, val: string) => ({
          maybeSingle: vi.fn(async () => ({
            data:
              val === PUBLIC_SAMPLE_BUSINESS_ID
                ? { ...clinicRow, id: PUBLIC_SAMPLE_BUSINESS_ID, name: "Aura Health Clinic" }
                : col === "id" && val === clinicId
                  ? clinicRow
                  : null,
            error: null,
          })),
        })),
        update: vi.fn((payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          return { eq: vi.fn(async () => ({ error: null })) };
        }),
      })),
    } as unknown as Parameters<typeof submitClinicClaim>[0];

    await expect(
      submitClinicClaim(db, {
        clinicIdOrSlug: PUBLIC_SAMPLE_BUSINESS_ID,
        claimantName: "Test",
        role: "Owner",
        email: "owner@test.com",
        phone: "9959639696",
      }),
    ).rejects.toThrow(/sample clinic cannot be claimed/i);

    const res = await submitClinicClaim(db, {
      clinicIdOrSlug: clinicId,
      claimantName: "Dr. Hanvi",
      role: "Owner",
      email: "dr@hanvidental.com",
      phone: "9959639696",
      note: "I own this clinic",
    });

    expect(res).toEqual({ ok: true, status: "pending", clinicName: "Hanvi Dental" });
    expect(updatedPayloads).toHaveLength(1);
    const savedClaim = (updatedPayloads[0]!["call_settings"] as { claim: Record<string, unknown> }).claim;
    expect(savedClaim["status"]).toBe("pending");
    expect(savedClaim["pending"]).toMatchObject({
      claimant_name: "Dr. Hanvi",
      email: "dr@hanvidental.com",
      phone_matches_listing: true,
      email_matches_website: true,
    });
  });

  it("approves a pending claim in 1 click, marks claimed, and generates signed admin portal links", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-signing-secret");
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const clinicRow = {
      id: clinicId,
      name: "Hanvi Dental",
      phone: "+91 99596 39696",
      test_code: "HANVI",
      portal_token: portalToken,
      call_settings: {
        claim: {
          status: "pending",
          pending: {
            id: "req-1",
            claimant_name: "Dr. Hanvi",
            role: "Owner",
            email: "dr@hanvidental.com",
            phone: "+91 99596 39696",
            note: "",
            request_type: "claim",
            submitted_at: "2026-12-10T08:00:00Z",
            phone_matches_listing: true,
            email_matches_website: true,
          },
        },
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
    } as unknown as Parameters<typeof approveClinicClaim>[0];

    const assignAdminRpc = vi.fn(async () => true);
    const result = await approveClinicClaim(db, {
      clinicId,
      siteOrigin: "https://conversationalaistudio.online",
      assignAdminRpc,
    });

    expect(result.ok).toBe(true);
    expect(result.adminAccountAssigned).toBe(true);
    expect(assignAdminRpc).toHaveBeenCalledWith("dr@hanvidental.com");
    expect(result.staffPortalUrl).toBe(`https://conversationalaistudio.online/portal/${portalToken}`);
    expect(result.adminPortalUrl).toMatch(
      new RegExp(`^https://conversationalaistudio\\.online/portal/${portalToken}\\?admin=[a-f0-9]{64}$`),
    );
    expect(result.whatsappHandoverUrl).toMatch(/^https:\/\/wa\.me\/919959639696\?text=/);

    const savedSettings = updatedPayloads[0]!["call_settings"] as {
      claim: { status: string; pending: unknown; claimed_by_email: string };
      crm: { stage: string };
    };
    expect(savedSettings.claim.status).toBe("claimed");
    expect(savedSettings.claim.pending).toBeNull();
    expect(savedSettings.claim.claimed_by_email).toBe("dr@hanvidental.com");
    expect(savedSettings.crm.stage).toBe("pilot_live");
  });

  it("rejects a pending claim and resets clinic status to unclaimed", async () => {
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({
          data: {
            id: clinicId,
            call_settings: {
              claim: {
                status: "pending",
                pending: {
                  id: "req-1",
                  claimant_name: "Stranger",
                  role: "Unknown",
                  email: "stranger@gmail.com",
                  phone: "+91 90000 00000",
                  note: "",
                  request_type: "claim",
                  submitted_at: "2026-12-10T08:00:00Z",
                  phone_matches_listing: false,
                  email_matches_website: false,
                },
              },
            },
          },
          error: null,
        })),
        update: vi.fn((payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          return { eq: vi.fn(async () => ({ error: null })) };
        }),
      })),
    } as unknown as Parameters<typeof rejectClinicClaim>[0];

    const res = await rejectClinicClaim(db, { clinicId, reason: "Unverified caller" });
    expect(res).toEqual({ ok: true });
    const savedClaim = (updatedPayloads[0]!["call_settings"] as { claim: Record<string, unknown> }).claim;
    expect(savedClaim["status"]).toBe("unclaimed");
    expect(savedClaim["pending"]).toBeNull();
    expect(savedClaim["last_rejection_reason"]).toBe("Unverified caller");
  });

  it("submits and approves a phone-only claim without requiring work email", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-signing-secret");
    const updatedPayloads: Array<Record<string, unknown>> = [];
    const clinicRow: Record<string, unknown> = {
      id: clinicId,
      name: "Shrikant Ega",
      phone: "+91 96768 72791",
      test_code: "SHRIKANTEG",
      portal_token: portalToken,
      notes: "",
      call_settings: { source: "auto_discovery", claim: { status: "unclaimed" } },
    };

    const db = {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: clinicRow, error: null })),
        update: vi.fn((payload: Record<string, unknown>) => {
          updatedPayloads.push(payload);
          clinicRow["call_settings"] = payload["call_settings"];
          return { eq: vi.fn(async () => ({ error: null })) };
        }),
      })),
    } as unknown as Parameters<typeof submitClinicClaim>[0];

    const submitRes = await submitClinicClaim(db, {
      clinicIdOrSlug: clinicId,
      claimantName: "Dr. Shrikant",
      role: "Owner / Doctor",
      phone: "+91 96768 72791",
    });
    expect(submitRes).toEqual({ ok: true, status: "pending", clinicName: "Shrikant Ega" });

    const assignAdminRpc = vi.fn(async () => true);
    const approveRes = await approveClinicClaim(db, {
      clinicId,
      siteOrigin: "https://conversationalaistudio.online",
      assignAdminRpc,
    });
    expect(approveRes.ok).toBe(true);
    expect(approveRes.claimantEmail).toBe("");
    expect(approveRes.emailSent).toBe(false);
    expect(approveRes.adminAccountAssigned).toBe(false);
    expect(assignAdminRpc).not.toHaveBeenCalled();
    expect(approveRes.whatsappHandoverUrl).toMatch(/^https:\/\/wa\.me\/919676872791\?text=/);
    const finalClaim = (updatedPayloads[1]!["call_settings"] as { claim: Record<string, unknown> })
      .claim;
    expect(finalClaim["status"]).toBe("claimed");
    expect(finalClaim["claimed_by_email"]).toBeNull();
    expect(finalClaim["claimed_by_phone"]).toBe("+91 96768 72791");
  });
});
