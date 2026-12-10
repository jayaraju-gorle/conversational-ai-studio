import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ stream: vi.fn(), from: vi.fn(), notice: vi.fn() }));
vi.mock("@/lib/server/public-clinic.server", () => ({
  publicAssistantInstructions: async () => "Fictional Aura sample instructions",
}));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@ai-sdk/openai", () => ({ createOpenAI: () => ({ responses: () => "test-model" }) }));
vi.mock("ai", () => ({
  createUIMessageStream: (options: unknown) => {
    mocks.notice(options);
    return {};
  },
  createUIMessageStreamResponse: () => new Response("notice"),
  convertToModelMessages: async () => [],
  isStepCount: () => 4,
  tool: (options: unknown) => options,
  streamText: mocks.stream,
}));
vi.mock("@/lib/server/run-id", () => ({
  createLovableAiGatewayRunIdFetch: () => ({}),
  getLovableAiGatewayRunId: () => undefined,
  withLovableAiGatewayRunIdHeader: (response: Response) => response,
}));
import { Route } from "@/routes/api/public/assistant";
import { handleAssistantGet, handleAssistantPost } from "./assistant-handler.server";
const handler = (
  Route as unknown as {
    server: { handlers: { POST: (args: { request: Request }) => Promise<Response> } };
  }
).server.handlers.POST;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("visitor contact updates", () => {
  it("reloads the saved TRY business instead of the current default", async () => {
    const messages = [
      { id: "try-iyashi", role: "user", parts: [{ type: "text", text: "TRY IYASHI" }] },
    ];
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi
        .fn()
        .mockResolvedValueOnce({ data: { messages, created_at: "2026-11-16T04:00:00Z" } })
        .mockResolvedValueOnce({ data: { id: "iyashi-id" } })
        .mockResolvedValueOnce({
          data: { id: "iyashi-id", name: "Iyashi Clinics", hours: {}, doctors: [] },
        }),
    };
    mocks.from.mockReturnValue(chain);
    const response = await handleAssistantGet({
      request: new Request("http://localhost/api/public/assistant?visitorId=visitor_secret_123456"),
    });
    expect(await response.json()).toEqual({
      messages,
      createdAt: "2026-11-16T04:00:00Z",
      demoBusiness: "Iyashi Clinics",
    });
    expect(chain.eq).toHaveBeenCalledWith("test_code", "IYASHI");
    expect(mocks.from).not.toHaveBeenCalledWith("app_settings");
  });
  it.each([undefined, "Bolna"] as const)(
    "TRY IVY switches to the saved business on public channel %s",
    async (channel) => {
      vi.stubEnv("LOVABLE_API_KEY", "test-key");
      const chain = {
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: "demo" } }),
        maybeSingle: vi
          .fn()
          .mockResolvedValueOnce({ data: { id: "ivy-id" } })
          .mockResolvedValueOnce({
            data: { id: "ivy-id", name: "Ivy Clinic", hours: {}, doctors: [] },
          }),
      };
      mocks.from.mockReturnValue(chain);
      await handleAssistantPost({
        ...(channel ? { channel } : {}),
        request: new Request("https://example.com", {
          method: "POST",
          body: JSON.stringify({
            visitorId: channel ? "bolna_1234567890123456" : "visitor_secret_123456",
            messages: [{ role: "user", parts: [{ type: "text", text: "TRY IVY" }] }],
          }),
        }),
      });
      expect(mocks.from).toHaveBeenCalledWith("clinics");
      expect(mocks.stream).not.toHaveBeenCalled();
      expect(mocks.notice).toHaveBeenCalledTimes(1);
    },
  );
  it("does not expose Bolna conversations to the public browser history reader", async () => {
    const response = await handleAssistantGet({
      request: new Request(
        "https://example.com/api/public/assistant?visitorId=bolna_1234567890123456",
      ),
    });
    expect(await response.json()).toEqual({ messages: [] });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects browser writes to the Bolna conversation namespace", async () => {
    const response = await handleAssistantPost({
      request: new Request("https://example.com/api/public/assistant", {
        method: "POST",
        body: JSON.stringify({
          visitorId: "bolna_1234567890123456",
          messages: [{ role: "user", parts: [{ type: "text", text: "Hello" }] }],
        }),
      }),
    });
    expect(response.status).toBe(400);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("updates the existing lead only within the server-resolved conversation", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    const update = vi.fn();
    const eq = vi.fn();
    const chain = {
      upsert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn(async () => ({ data: { id: "visitor-conversation" }, error: null })),
      eq,
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => ({ data: { id: "existing-lead" }, error: null })),
      update,
      insert: vi.fn(),
      error: null,
    };
    update.mockReturnValue(chain);
    eq.mockReturnValue(chain);
    mocks.from.mockReturnValue(chain);
    mocks.stream.mockReturnValue({ toUIMessageStreamResponse: () => new Response("ok") });
    await handler({
      request: new Request("http://localhost/api/public/assistant", {
        method: "POST",
        body: JSON.stringify({
          visitorId: "visitor_secret_123456",
          messages: [
            { id: "m1", role: "user", parts: [{ type: "text", text: "Update my phone" }] },
          ],
        }),
      }),
    });
    const call = mocks.stream.mock.calls[0];
    if (!call) throw new Error("Assistant stream was not started");
    expect(Object.keys(call[0].tools)).toEqual([
      "save_lead",
      "list_clinics",
      "lookup_clinic",
      "request_appointment",
    ]);
    const execute = call[0].tools.save_lead.execute;
    const result = await execute({
      name: "Ram",
      email: "ram@example.com",
      phone: "+91 9876543210",
      company: null,
      interest: null,
    });
    expect(result).toEqual({ saved: true, updated: true });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ phone: "+91 9876543210" }));
    expect(eq).toHaveBeenCalledWith("conversation_id", "visitor-conversation");
    expect(eq).toHaveBeenCalledWith("id", "existing-lead");
    expect(chain.insert).not.toHaveBeenCalled();
  });

  it("allows common platform website chat to discover and book for any onboarded clinic", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    const hanviId = "11111111-1111-4111-8111-111111111111";
    const lotusId = "22222222-2222-4222-8222-222222222222";
    const clinicRows = [
      {
        id: "ddba5e0f-a003-4d8b-9af6-339712f5564e",
        name: "Aura Health Clinic",
        test_code: "AURA",
        address: "Green Park, Hyderabad",
        hours: [],
        doctors: [{ name: "Dr. Anika Rao", specialty: "General Physician", days: "Mon-Sat", fee: "₹600" }],
      },
      {
        id: hanviId,
        name: "Hanvi's Kondapur Dental Hospital",
        test_code: "HANVI",
        address: "Kondapur, Hyderabad",
        hours: [],
        doctors: [{ name: "Dr. Hanvi", specialty: "Dentistry", days: "Mon-Sun", fee: "₹500" }],
      },
      {
        id: lotusId,
        name: "Lotus Children's Clinic",
        test_code: "LOTUS",
        address: "Gachibowli, Hyderabad",
        hours: [],
        doctors: [{ name: "Dr. Priya", specialty: "Pediatrics", days: "Mon-Sat", fee: "₹700" }],
      },
    ];
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockImplementation((table: string) => {
      if (table === "assistant_conversations") {
        return {
          upsert: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnThis(),
          single: vi.fn(async () => ({ data: { id: "common-convo" }, error: null })),
        };
      }
      if (table === "clinics") {
        return {
          select: vi.fn().mockReturnValue({
            limit: vi.fn(async () => ({ data: clinicRows, error: null })),
            eq: vi.fn((col: string, val: string) => ({
              maybeSingle: vi.fn(async () => ({
                data:
                  clinicRows.find((c) =>
                    col === "id" ? c.id === val : c.test_code.toUpperCase() === val.toUpperCase(),
                  ) ?? null,
                error: null,
              })),
            })),
          }),
        };
      }
      if (table === "clinic_appointment_requests") return { insert };
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: null, error: null })),
      };
    });
    mocks.stream.mockReturnValue({ toUIMessageStreamResponse: () => new Response("ok") });

    await handleAssistantPost({
      request: new Request("http://localhost/api/public/assistant", {
        method: "POST",
        body: JSON.stringify({
          visitorId: "visitor_secret_123456",
          messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "Which clinics can I book?" }] }],
        }),
      }),
    });

    const call = mocks.stream.mock.calls[0];
    if (!call) throw new Error("Assistant stream was not started");
    expect(call[0].instructions).toContain("MULTI-CLINIC MARKETPLACE ROUTING");
    expect(Object.keys(call[0].tools)).toEqual([
      "save_lead",
      "list_clinics",
      "lookup_clinic",
      "request_appointment",
    ]);

    const listed = await call[0].tools.list_clinics.execute({});
    expect(listed.count).toBe(2);
    expect(listed.clinics.map((c: { name: string }) => c.name)).toEqual([
      "Hanvi's Kondapur Dental Hospital",
      "Lotus Children's Clinic",
    ]);

    const missingPhone = await call[0].tools.request_appointment.execute({
      clinic_id: lotusId,
      name: "Meera",
      preferred_time: "Tomorrow 5 PM",
    });
    expect(missingPhone).toMatchObject({ ok: false });
    expect(insert).not.toHaveBeenCalled();

    const booked = await call[0].tools.request_appointment.execute({
      clinic_id: lotusId,
      name: "Meera",
      phone: "+91 9876543210",
      preferred_time: "Tomorrow 5 PM",
    });
    expect(booked).toEqual({
      ok: true,
      clinic_id: lotusId,
      clinic_name: "Lotus Children's Clinic",
    });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: lotusId,
        channel: "Browser",
        patient_name: "Meera",
        phone: "+91 9876543210",
        doctor: "Dr. Priya",
      }),
    );
  });

  it("scopes GET and POST assistant requests to a dedicated clinicId and blocks switching via TRY/EXIT", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    const clinicId = "11111111-1111-4111-8111-111111111111";
    const clinicRow = {
      id: clinicId,
      name: "Hanvi's Kondapur Dental Hospital",
      phone: "+91 99596 39696",
      hours: [],
      doctors: [{ name: "Dr. Hanvi", specialty: "Dentistry", days: "Mon-Sun", fee: "₹500" }],
    };
    const insert = vi.fn().mockResolvedValue({ error: null });
    const chain = {
      upsert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn(async () => ({ data: { id: "visitor-conversation" }, error: null })),
      maybeSingle: vi
        .fn()
        .mockResolvedValueOnce({ data: { messages: [], created_at: "2026-11-20T09:00:00Z" } })
        .mockResolvedValueOnce({ data: clinicRow })
        .mockResolvedValueOnce({ data: clinicRow })
        .mockResolvedValueOnce({ data: clinicRow })
        .mockResolvedValueOnce({ data: clinicRow })
        .mockResolvedValueOnce({ data: null })
        .mockResolvedValueOnce({ data: null }),
      insert,
    };
    mocks.from.mockReturnValue(chain);
    mocks.stream.mockReturnValue({ toUIMessageStreamResponse: () => new Response("ok") });

    const getResponse = await handleAssistantGet({
      request: new Request(
        `http://localhost/api/public/assistant?visitorId=visitor_secret_123456&clinicId=${clinicId}`,
      ),
    });
    expect(await getResponse.json()).toEqual({
      messages: [],
      createdAt: "2026-11-20T09:00:00Z",
      demoBusiness: "Hanvi's Kondapur Dental Hospital",
    });

    await handleAssistantPost({
      request: new Request("http://localhost/api/public/assistant", {
        method: "POST",
        body: JSON.stringify({
          visitorId: "visitor_secret_123456",
          clinicId,
          messages: [
            { id: "m0", role: "user", parts: [{ type: "text", text: "TRY LOTUS" }] },
            { id: "m1", role: "user", parts: [{ type: "text", text: "Book tomorrow 5pm" }] },
          ],
        }),
      }),
    });

    const call = mocks.stream.mock.calls[0];
    if (!call) throw new Error("Assistant stream was not started");
    expect(mocks.notice).not.toHaveBeenCalled();
    expect(call[0].instructions).toContain("STRICT CLINIC SCOPE");
    expect(call[0].instructions).not.toContain("MULTI-CLINIC MARKETPLACE ROUTING");
    expect(call[0].instructions).not.toContain("type EXIT to go back to Mirai");
    expect(Object.keys(call[0].tools)).toEqual(["request_appointment"]);
    const result = await call[0].tools.request_appointment.execute({
      name: "Arun",
      phone: "+91 9876543210",
      preferred_time: "Tomorrow 5pm",
    });
    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        clinic_id: clinicId,
        channel: "Browser",
        patient_name: "Arun",
        phone: "+91 9876543210",
      }),
    );
  });
});
