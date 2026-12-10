import type { UIMessage } from "ai";
import { describe, expect, it, vi } from "vitest";
import { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import {
  activeToolClinicSelection,
  clinicAppointmentTools,
  listOnboardedClinics,
  marketplaceClinicTools,
  matchMentionedClinic,
  phoneClinicTools,
  resolveTrial,
} from "./clinic-mode.server";

function msg(role: "user" | "assistant", text: string, id: string = crypto.randomUUID()): UIMessage {
  return {
    id,
    role,
    parts: [{ type: "text", text }],
  };
}

const CLINICS = [
  { id: PUBLIC_SAMPLE_BUSINESS_ID, name: "Aura Health Clinic", test_code: "AURA", doctors: [] },
  {
    id: "clinic-hanvi",
    name: "Hanvi's Kondapur Dental Hospital",
    test_code: "HANVI",
    doctors: [{ name: "Dr. Sandeep", specialty: "Dentistry", days: "Mon-Sat", fee: "₹500" }],
  },
  {
    id: "clinic-lotus",
    name: "Lotus Children's Clinic",
    test_code: "LOTUS",
    doctors: [],
  },
  {
    id: "clinic-best-smiles",
    name: "Best Smiles Dental Clinic - Kondapur, Hyderabad",
    test_code: "BESTSMILES",
    doctors: [],
  },
  {
    id: "clinic-jk",
    name: "JK Dental",
    test_code: "JKDENTAL",
    doctors: [],
  },
  {
    id: "clinic-sun",
    name: "Sun Dental",
    test_code: "SUNDENTAL",
    doctors: [{ name: "Dr. Sujatha", specialty: "Dentistry", days: "Mon-Sat", fee: "₹400" }],
  },
  {
    id: "clinic-shrikant",
    name: "Shrikant Ega",
    test_code: "SHRIKANTEG",
    doctors: [],
  },
];

describe("matchMentionedClinic", () => {
  it("matches a clinic when the caller speaks its distinctive name naturally", () => {
    const matched = matchMentionedClinic(CLINICS, [
      msg("user", "Hi, I want an appointment at Hanvi's dental clinic tomorrow at 11 AM"),
    ]);
    expect(matched).toBe("clinic-hanvi");
  });

  it("matches possessive-free variations like Hanvis or the clinic short code", () => {
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Can I book a slot at Hanvis for tomorrow?")]),
    ).toBe("clinic-hanvi");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Check Lotus doctor timings please")]),
    ).toBe("clinic-lotus");
  });

  it("ignores generic words like dental, clinic, hospital, or locality alone", () => {
    const matched = matchMentionedClinic(CLINICS, [
      msg("user", "I need a dental hospital in Kondapur tomorrow at 11 AM"),
    ]);
    expect(matched).toBeNull();
  });

  it("prefers the most recently mentioned clinic in multi-turn calls", () => {
    const matched = matchMentionedClinic(CLINICS, [
      msg("user", "Tell me about Lotus clinic"),
      msg("assistant", "Sure, here are Lotus hours."),
      msg("user", "Actually I want Hanvi's dental hospital instead"),
    ]);
    expect(matched).toBe("clinic-hanvi");
  });

  it("returns null when two clinics tie on an ambiguous mention", () => {
    const tiedClinics = [
      { id: "c1", name: "Sunrise Dental Clinic", test_code: "SUN1" },
      { id: "c2", name: "Sunrise Eye Hospital", test_code: "SUN2" },
    ];
    expect(matchMentionedClinic(tiedClinics, [msg("user", "Book at Sunrise please")])).toBeNull();
  });

  it("handles phone STT phonetic/singular variations, short names, and doctor names", () => {
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "I want an appointment at Hanvee dental clinic")]),
    ).toBe("clinic-hanvi");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Can I book at Hanwi dental hospital?")]),
    ).toBe("clinic-hanvi");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Book a slot at Best Smile dental clinic")]),
    ).toBe("clinic-best-smiles");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "I want to visit JK Dental tomorrow")]),
    ).toBe("clinic-jk");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Book an appointment at Sun Dental")]),
    ).toBe("clinic-sun");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Is Srikant Ega available today?")]),
    ).toBe("clinic-shrikant");
    expect(
      matchMentionedClinic(CLINICS, [msg("user", "Can I book an appointment with Dr. Sandeep?")]),
    ).toBe("clinic-hanvi");
  });

  it("does not falsely match ordinary conversation words to clinic names", () => {
    expect(
      matchMentionedClinic(CLINICS, [
        msg("user", "I am having a toothache on Sunday, can you check handy timings?"),
      ]),
    ).toBeNull();
  });
});

describe("Phone multi-clinic routing in resolveTrial & phoneClinicTools", () => {
  const fullClinics = CLINICS.map((c) => ({
    ...c,
    phone: "+91 99596 39696",
    emergency_phone: "108",
    email: "",
    address: "Kondapur, Hyderabad",
    map_url: "",
    hours: [],
    insurance: "",
    notes: "",
  }));

  function mockDb(insert = vi.fn().mockResolvedValue({ error: null })) {
    const clinicsApi = {
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: fullClinics, error: null }),
      eq: vi.fn((col: string, val: string) => ({
        maybeSingle: vi.fn().mockResolvedValue({
          data:
            fullClinics.find((c) =>
              col === "id" ? c.id === val : c.test_code?.toUpperCase() === val.toUpperCase(),
            ) ?? null,
          error: null,
        }),
      })),
    };
    return {
      from: vi.fn((table: string) => {
        if (table === "clinics") return clinicsApi;
        if (table === "clinic_appointment_requests") return { insert };
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }),
    } as unknown as Parameters<typeof resolveTrial>[0];
  }

  it("switches to Hanvi on Phone even when WhatsApp phone-context pinned TRY AURA", async () => {
    const db = mockDb();
    const history: UIMessage[] = [
      msg("user", "TRY AURA", "phone-context-1"),
      msg("user", "[WhatsApp 2026-11-30] Hi Aura", "phone-wa-1"),
      msg("assistant", "[WhatsApp 2026-11-30] Hello from Aura", "phone-wa-2"),
      msg("user", "Actually I want to book an appointment with Hanvi Dental Clinic tomorrow at 11 AM"),
    ];
    const resolved = await resolveTrial(db, history, "Phone");
    expect(resolved.session?.id).toBe("clinic-hanvi");
    expect(resolved.session?.name).toBe("Hanvi's Kondapur Dental Hospital");
  });

  it("stays on Aura when phone-context pinned TRY AURA and caller does not name another clinic", async () => {
    const db = mockDb();
    const history: UIMessage[] = [
      msg("user", "TRY AURA", "phone-context-1"),
      msg("user", "[WhatsApp 2026-11-30] Hi Aura", "phone-wa-1"),
      msg("user", "Yes please continue my booking for 5 PM"),
    ];
    const resolved = await resolveTrial(db, history, "Phone");
    expect(resolved.session).toBeNull();
  });

  it("persists a clinic selected via lookup_clinic tool across subsequent phone turns", async () => {
    const db = mockDb();
    const history: UIMessage[] = [
      msg("user", "Can you check Kondapur dental clinic?"),
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-lookup_clinic",
            output: { found: true, selected_clinic_id: "clinic-hanvi", matches: [] },
          } as never,
          { type: "text", text: "Sure, I found Hanvi's Kondapur Dental Hospital." },
        ],
      },
      msg("user", "Great, book me for tomorrow 11 AM, my name is Arun"),
    ];
    expect(activeToolClinicSelection(history)?.clinicId).toBe("clinic-hanvi");
    const resolved = await resolveTrial(db, history, "Phone");
    expect(resolved.session?.id).toBe("clinic-hanvi");
  });

  it("switches back to Aura if the caller explicitly mentions Aura after another clinic", async () => {
    const db = mockDb();
    const history: UIMessage[] = [
      msg("user", "Check Hanvi Dental Clinic timings"),
      msg("assistant", "Hanvi is open 10 AM to 8 PM."),
      msg("user", "Actually switch back to Aura Health Clinic"),
    ];
    const resolved = await resolveTrial(db, history, "Phone");
    expect(resolved.session).toBeNull();
  });

  it("phoneClinicTools books under the requested clinic instead of Aura and refuses unknown clinics", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const db = mockDb(insert);
    // Even if activeClinicId started as Aura demo:
    const tools = phoneClinicTools(db, PUBLIC_SAMPLE_BUSINESS_ID, "919876543210");

    const lookup = await tools.lookup_clinic.execute!(
      { query: "Hanvee dental clinic" },
      { toolCallId: "tc-lookup", messages: [] } as never,
    );
    expect(lookup).toMatchObject({ found: true, selected_clinic_id: "clinic-hanvi" });

    const booked = await tools.request_appointment.execute!(
      { clinic_name: "Hanvi Dental Clinic", name: "Arun", preferred_time: "Tomorrow 11 AM" },
      { toolCallId: "tc-book", messages: [] } as never,
    );
    expect(booked).toEqual({
      ok: true,
      clinic_id: "clinic-hanvi",
      clinic_name: "Hanvi's Kondapur Dental Hospital",
    });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: "clinic-hanvi",
        channel: "Phone",
        patient_name: "Arun",
        phone: "919876543210",
      }),
    );

    insert.mockClear();
    const unknown = await tools.request_appointment.execute!(
      { clinic_name: "Nonexistent XYZ Hospital", name: "Arun", preferred_time: "Tomorrow 11 AM" },
      { toolCallId: "tc-unknown", messages: [] } as never,
    );
    expect(unknown).toMatchObject({ ok: false });
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("clinicAppointmentTools", () => {
  it("tags Phone channel bookings as Phone and falls back to caller ID", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const db = { from: vi.fn().mockReturnValue({ insert }) } as unknown as Parameters<
      typeof clinicAppointmentTools
    >[0];
    const tools = clinicAppointmentTools(db, "clinic-hanvi", "Phone", "919876543210");
    const result = await tools.request_appointment.execute!(
      { name: "Arjun", preferred_time: "Tomorrow 11 AM" },
      { toolCallId: "tc-1", messages: [] } as never,
    );
    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({
      clinic_id: "clinic-hanvi",
      channel: "Phone",
      patient_name: "Arjun",
      phone: "919876543210",
      doctor: "",
      preferred_time: "Tomorrow 11 AM",
      reason: "",
    });
  });

  it("auto-fills the clinic's sole doctor when professional is omitted", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const db = { from: vi.fn().mockReturnValue({ insert }) } as unknown as Parameters<
      typeof clinicAppointmentTools
    >[0];
    const tools = clinicAppointmentTools(
      db,
      "clinic-hanvi",
      "Website",
      "919876543210",
      "Dr. Hanvi Rao",
    );
    const result = await tools.request_appointment.execute!(
      { name: "Arjun", preferred_time: "Tomorrow 11 AM" },
      { toolCallId: "tc-2", messages: [] } as never,
    );
    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: "clinic-hanvi",
        channel: "Browser",
        patient_name: "Arjun",
        doctor: "Dr. Hanvi Rao",
      }),
    );
  });

  it("exposes single_doctor metadata in lookup_clinic and auto-fills doctor on phone booking", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const singleDocClinic = {
      id: "clinic-hanvi",
      name: "Hanvi's Kondapur Dental Hospital",
      test_code: "HANVI",
      phone: "919999999999",
      address: "Kondapur, Hyderabad",
      hours: [],
      doctors: [{ name: "Dr. Hanvi Rao", specialty: "Dentist", days: "Mon-Sat", fee: "₹500" }],
    };
    const db = {
      from: vi.fn((table: string) => {
        if (table === "clinic_appointment_requests") return { insert };
        return {
          select: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue({ data: [singleDocClinic], error: null }),
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: singleDocClinic, error: null }),
            }),
          }),
        };
      }),
    } as unknown as Parameters<typeof phoneClinicTools>[0];

    const tools = phoneClinicTools(db, PUBLIC_SAMPLE_BUSINESS_ID, "919876543210");
    const lookup = (await tools.lookup_clinic.execute!(
      { query: "Hanvi" },
      { toolCallId: "tc-lookup-1doc", messages: [] } as never,
    )) as { matches: Array<{ doctor_count: number; single_doctor?: string; booking_note?: string }> };
    expect(lookup.matches[0]?.doctor_count).toBe(1);
    expect(lookup.matches[0]?.single_doctor).toBe("Dr. Hanvi Rao");
    expect(lookup.matches[0]?.booking_note).toContain("Do NOT ask the caller which doctor");

    await tools.request_appointment.execute!(
      { clinic_name: "Hanvi", name: "Sita", preferred_time: "Tomorrow 5 PM" },
      { toolCallId: "tc-book-1doc", messages: [] } as never,
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: "clinic-hanvi",
        patient_name: "Sita",
        doctor: "Dr. Hanvi Rao",
      }),
    );
  });
});

describe("Marketplace mode vs dedicated clinic scope", () => {
  const fullClinics = CLINICS.map((c) => ({
    ...c,
    phone: "+91 99596 39696",
    emergency_phone: "108",
    email: "",
    address: c.id === "clinic-lotus" ? "Gachibowli, Hyderabad" : "Kondapur, Hyderabad",
    map_url: "",
    hours: [],
    insurance: "",
    notes: "",
  }));

  function mockDb(insert = vi.fn().mockResolvedValue({ error: null })) {
    const clinicsApi = {
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: fullClinics, error: null }),
      eq: vi.fn((col: string, val: string) => ({
        maybeSingle: vi.fn().mockResolvedValue({
          data:
            fullClinics.find((c) =>
              col === "id" ? c.id === val : c.test_code?.toUpperCase() === val.toUpperCase(),
            ) ?? null,
          error: null,
        }),
      })),
    };
    return {
      from: vi.fn((table: string) => {
        if (table === "clinics") return clinicsApi;
        if (table === "clinic_appointment_requests") return { insert };
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }),
    } as unknown as Parameters<typeof resolveTrial>[0];
  }

  it("listOnboardedClinics lists real onboarded clinics, excludes Aura demo, and filters by specialty/area", async () => {
    const db = mockDb();
    const all = await listOnboardedClinics(db);
    expect(all.total_onboarded).toBe(6);
    expect(all.clinics.some((c) => c.clinic_id === PUBLIC_SAMPLE_BUSINESS_ID)).toBe(false);

    const genericBrowse = await listOnboardedClinics(db, "show all available clinics");
    expect(genericBrowse.clinics).toHaveLength(6);

    const gachibowli = await listOnboardedClinics(db, "Gachibowli");
    expect(gachibowli.clinics.map((c) => c.clinic_id)).toEqual(["clinic-lotus"]);

    const dental = await listOnboardedClinics(db, "dental");
    expect(dental.clinics.map((c) => c.clinic_id)).toEqual(
      expect.arrayContaining(["clinic-hanvi", "clinic-best-smiles", "clinic-jk", "clinic-sun"]),
    );
    expect(dental.clinics.map((c) => c.clinic_id)).not.toContain("clinic-lotus");
  });

  it("resolves naturally mentioned clinics on common Website and WhatsApp channels", async () => {
    const db = mockDb();
    for (const channel of ["Website", "WhatsApp"] as const) {
      const resolved = await resolveTrial(
        db,
        [msg("user", "Can I book an appointment at Sun Dental tomorrow?")],
        channel,
      );
      expect(resolved.scoped).toBe(false);
      expect(resolved.session?.id).toBe("clinic-sun");
      expect(resolved.session?.name).toBe("Sun Dental");
    }
  });

  it("strictly locks scopedClinicId on individual clinic pages, ignoring TRY, EXIT, and other clinic mentions", async () => {
    const db = mockDb();
    const tryOther = await resolveTrial(
      db,
      [msg("user", "TRY LOTUS")],
      "Website",
      undefined,
      "HANVI",
    );
    expect(tryOther.scoped).toBe(true);
    expect(tryOther.notice).toBeNull();
    expect(tryOther.session?.id).toBe("clinic-hanvi");
    expect(tryOther.session?.instructions).toContain("STRICT CLINIC SCOPE");
    expect(tryOther.session?.instructions).not.toContain("type EXIT to go back to Mirai");

    const exitAttempt = await resolveTrial(
      db,
      [msg("user", "EXIT")],
      "Website",
      undefined,
      "HANVI",
    );
    expect(exitAttempt.scoped).toBe(true);
    expect(exitAttempt.notice).toBeNull();
    expect(exitAttempt.session?.id).toBe("clinic-hanvi");

    const mentionOther = await resolveTrial(
      db,
      [msg("user", "Actually book me at Lotus Children's Clinic instead")],
      "Website",
      undefined,
      "HANVI",
    );
    expect(mentionOther.scoped).toBe(true);
    expect(mentionOther.session?.id).toBe("clinic-hanvi");
  });

  it("marketplaceClinicTools enforces Website phone capture, tags channel correctly, and books WhatsApp with fallback phone", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const db = mockDb(insert);

    const webTools = marketplaceClinicTools(db, {
      channel: "Website",
      activeClinicId: PUBLIC_SAMPLE_BUSINESS_ID,
    });
    const noPhone = await webTools.request_appointment.execute!(
      { clinic_name: "Sun Dental", name: "Kiran", preferred_time: "Tomorrow 11 AM" },
      { toolCallId: "tc-web-nophone", messages: [] } as never,
    );
    expect(noPhone).toMatchObject({ ok: false });
    expect(insert).not.toHaveBeenCalled();

    const webBooked = await webTools.request_appointment.execute!(
      {
        clinic_name: "Sun Dental",
        name: "Kiran",
        phone: "+91 9876543210",
        preferred_time: "Tomorrow 11 AM",
      },
      { toolCallId: "tc-web-book", messages: [] } as never,
    );
    expect(webBooked).toEqual({
      ok: true,
      clinic_id: "clinic-sun",
      clinic_name: "Sun Dental",
    });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: "clinic-sun",
        channel: "Browser",
        patient_name: "Kiran",
        phone: "+91 9876543210",
        doctor: "Dr. Sujatha",
      }),
    );

    insert.mockClear();
    const waTools = marketplaceClinicTools(db, {
      channel: "WhatsApp",
      activeClinicId: PUBLIC_SAMPLE_BUSINESS_ID,
      fallbackPhone: "919111222333",
    });
    const waBooked = await waTools.request_appointment.execute!(
      { clinic_name: "Hanvi Dental", name: "Divya", preferred_time: "Tomorrow 5 PM" },
      { toolCallId: "tc-wa-book", messages: [] } as never,
    );
    expect(waBooked).toEqual({
      ok: true,
      clinic_id: "clinic-hanvi",
      clinic_name: "Hanvi's Kondapur Dental Hospital",
    });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: "clinic-hanvi",
        channel: "WhatsApp",
        patient_name: "Divya",
        phone: "919111222333",
        doctor: "Dr. Sandeep",
      }),
    );
  });
});
