import type { UIMessage } from "ai";
import { describe, expect, it, vi } from "vitest";
import { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import { clinicAppointmentTools, matchMentionedClinic } from "./clinic-mode.server";

function msg(role: "user" | "assistant", text: string): UIMessage {
  return {
    id: crypto.randomUUID(),
    role,
    parts: [{ type: "text", text }],
  };
}

const CLINICS = [
  { id: PUBLIC_SAMPLE_BUSINESS_ID, name: "Aura Health Clinic", test_code: "AURA" },
  {
    id: "clinic-hanvi",
    name: "Hanvi's Kondapur Dental Hospital",
    test_code: "HANVI",
  },
  {
    id: "clinic-lotus",
    name: "Lotus Children's Clinic",
    test_code: "LOTUS",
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
});
