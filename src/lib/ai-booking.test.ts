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

  it("builds Dentist/MedicalClinic JSON-LD with structured address, sameAs, ReserveAction, FAQPage, and BreadcrumbList", () => {
    const ld = buildClinicJsonLd(
      {
        id: "11111111-1111-4111-8111-111111111111",
        shortCode: "HANVI",
        name: "Hanvi's Kondapur Dental Hospital",
        phone: "+91 99596 39696",
        emergency_phone: "",
        email: "",
        address: "63B, Kondapur, Hyderabad, Telangana 500084",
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
          "Premier painless dentistry. Website: https://hanvidental.example.com/\n\nFAQs:\nQ: Is parking available?\nA: Yes, street parking nearby.",
      },
      "https://conversationalaistudio.online/c/hanvis-kondapur-dental-hospital-hanvi",
    );

    expect(ld["@graph"]).toHaveLength(3);
    const clinicNode = ld["@graph"][0] as Record<string, unknown>;
    expect(clinicNode["@type"]).toEqual(["Dentist", "MedicalClinic"]);
    expect(clinicNode["medicalSpecialty"]).toBe("Painless Dentistry");
    expect(clinicNode["sameAs"]).toEqual([
      "https://hanvidental.example.com/",
      "https://www.google.com/maps/search/?api=1&query=17.4601,78.3612",
    ]);
    expect(clinicNode["address"]).toEqual({
      "@type": "PostalAddress",
      streetAddress: "63B, Kondapur, Hyderabad, Telangana 500084",
      addressLocality: "Hyderabad",
      addressRegion: "Telangana",
      postalCode: "500084",
      addressCountry: "IN",
    });
    expect(clinicNode["potentialAction"]).toBeDefined();
    const faqNode = ld["@graph"][1] as Record<string, unknown>;
    expect(faqNode["@type"]).toBe("FAQPage");
    const breadcrumbNode = ld["@graph"][2] as Record<string, unknown>;
    expect(breadcrumbNode["@type"]).toBe("BreadcrumbList");
  });

  it("auto-generates grounded FAQPage entries when custom FAQs are absent", () => {
    const ld = buildClinicJsonLd(
      {
        id: "22222222-2222-4222-8222-222222222222",
        shortCode: "SHRIKANT",
        name: "Shrikant Ega",
        phone: "+91 96768 72791",
        emergency_phone: "",
        email: "",
        address: "Plot No 1474, Kondapur, Hyderabad, Telangana 500084",
        map_url: "",
        hours: [{ day: "Monday", open: true, slots: [{ from: "10:00", to: "19:00" }] }],
        doctors: [],
        insurance: "",
        notes: "Shrikant Ega (Doctor). Website: http://www.thespinesure.com/",
      },
      "https://conversationalaistudio.online/c/shrikant-ega-shrikanteg",
    );

    expect(ld["@graph"]).toHaveLength(3);
    const clinicNode = ld["@graph"][0] as Record<string, unknown>;
    expect(clinicNode["@type"]).toEqual(["Physician", "MedicalClinic"]);
    const faqNode = ld["@graph"][1] as { "@type": string; mainEntity: Array<{ name: string }> };
    expect(faqNode["@type"]).toBe("FAQPage");
    expect(faqNode.mainEntity.length).toBe(3);
    expect(faqNode.mainEntity[0]?.name).toContain("Shrikant Ega");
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

  it("handles full MCP Streamable HTTP discovery lifecycle (initialize, tools/list, resources/list, prompts/list)", async () => {
    const { handleMcpPost } = await import("./server/ai-booking.server");
    const post = (body: unknown, sessionId?: string) =>
      handleMcpPost(
        new Request("https://conversationalaistudio.online/api/public/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
          },
          body: JSON.stringify(body),
        }),
      );

    const initRes = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "openai", version: "1.0" } },
    });
    expect(initRes.status).toBe(200);
    const sid = initRes.headers.get("Mcp-Session-Id");
    expect(sid).toBeTruthy();
    const initJson = (await initRes.json()) as { result: { protocolVersion: string } };
    expect(initJson.result.protocolVersion).toBe("2025-06-18");

    const notifRes = await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sid ?? undefined);
    expect(notifRes.status).toBe(202);

    const [toolsRes, resourcesRes, templatesRes, promptsRes] = await Promise.all([
      post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, sid ?? undefined),
      post({ jsonrpc: "2.0", id: 3, method: "resources/list", params: {} }, sid ?? undefined),
      post({ jsonrpc: "2.0", id: 4, method: "resources/templates/list", params: {} }, sid ?? undefined),
      post({ jsonrpc: "2.0", id: 5, method: "prompts/list", params: {} }, sid ?? undefined),
    ]);
    expect(((await toolsRes.json()) as { result: { tools: unknown[] } }).result.tools).toHaveLength(3);
    expect(((await resourcesRes.json()) as { result: { resources: unknown[] } }).result.resources).toEqual([]);
    expect(((await templatesRes.json()) as { result: { resourceTemplates: unknown[] } }).result.resourceTemplates).toEqual([]);
    expect(((await promptsRes.json()) as { result: { prompts: unknown[] } }).result.prompts).toEqual([]);
  });
});
