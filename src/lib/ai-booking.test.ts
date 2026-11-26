import { describe, expect, it } from "vitest";
import {
  buildClinicJsonLd,
  buildClinicSlug,
  buildOpenApiSpec,
  extractClinicCodeFromSlug,
  normalizeAiChannel,
  PublicAppointmentInputSchema,
} from "./ai-booking";

describe("ai-booking helpers", () => {
  it("normalizes AI platform channel names cleanly", () => {
    expect(normalizeAiChannel("ChatGPT")).toBe("ChatGPT");
    expect(normalizeAiChannel("openai-gpt")).toBe("ChatGPT");
    expect(normalizeAiChannel("Claude Desktop")).toBe("Claude");
    expect(normalizeAiChannel("Gemini")).toBe("Gemini");
    expect(normalizeAiChannel("Grok")).toBe("Grok");
    expect(normalizeAiChannel("")).toBe("AI Assistant");
  });

  it("validates public appointment booking payloads", () => {
    const ok = PublicAppointmentInputSchema.safeParse({
      patient_name: "Arun",
      phone: "+91 98765 43210",
      preferred_time: "Tomorrow 5:00 PM",
      doctor: "Dental Specialist Team",
      reason: "Routine checkup",
      source: "ChatGPT",
    });
    expect(ok.success).toBe(true);

    const badPhone = PublicAppointmentInputSchema.safeParse({
      patient_name: "Arun",
      phone: "123",
      preferred_time: "Tomorrow 5:00 PM",
    });
    expect(badPhone.success).toBe(false);
  });

  it("builds Dentist/MedicalClinic JSON-LD with ReserveAction and FAQPage", () => {
    const ld = buildClinicJsonLd(
      {
        id: "11111111-1111-4111-8111-111111111111",
        shortCode: "HANVI",
        name: "Hanvi's Kondapur Dental Hospital",
        phone: "+91 99596 39696",
        emergency_phone: "",
        email: "",
        address: "63B, Kondapur, Hyderabad 500084",
        map_url: "https://www.google.com/maps/search/?api=1&query=17.4601,78.3612",
        hours: [{ day: "Monday", open: true, slots: [{ from: "11:00", to: "20:00" }] }],
        doctors: [
          {
            name: "Dental Specialist Team",
            specialty: "Painless Dentistry",
            days: "Mon-Sun",
            fee: "₹500",
          },
        ],
        insurance: "",
        notes:
          "Premier painless dentistry.\n\nFAQs:\nQ: Is parking available?\nA: Yes, street parking nearby.",
      },
      "https://conversationalaistudio.online/web-agent/HANVI",
    );

    expect(ld["@graph"]).toHaveLength(2);
    const clinicNode = ld["@graph"][0] as Record<string, unknown>;
    expect(clinicNode["@type"]).toEqual(["Dentist", "MedicalClinic"]);
    expect(clinicNode["potentialAction"]).toBeDefined();
    const faqNode = ld["@graph"][1] as Record<string, unknown>;
    expect(faqNode["@type"]).toBe("FAQPage");
  });

  it("builds a valid OpenAPI 3.1 spec with search, details, and booking endpoints", () => {
    const spec = buildOpenApiSpec("https://conversationalaistudio.online");
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.info.termsOfService).toBe("https://conversationalaistudio.online/terms");
    expect(Object.keys(spec.paths)).toEqual([
      "/api/public/clinics",
      "/api/public/clinics/{id}",
      "/api/public/clinics/{id}/appointments",
    ]);
  });

  it("builds SEO clinic slugs and extracts trailing short codes", () => {
    const slug = buildClinicSlug("Hanvi's Kondapur Dental Hospital", "HANVI");
    expect(slug).toBe("hanvis-kondapur-dental-hospital-hanvi");
    expect(extractClinicCodeFromSlug(slug)).toBe("hanvi");
    expect(buildClinicSlug("Aura Health Clinic", "AURA")).toBe("aura-health-clinic-aura");
    expect(extractClinicCodeFromSlug("HANVI")).toBe("HANVI");
  });
});
