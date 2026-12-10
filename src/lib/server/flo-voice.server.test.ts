import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  resolveTrial: vi.fn(),
  handleAssistantPost: vi.fn(),
}));
vi.mock("@/lib/server/clinic-mode.server", () => ({ resolveTrial: mocks.resolveTrial }));
vi.mock("@/lib/server/public-clinic.server", () => ({ publicAssistantInstructions: async () => "Fictional Aura sample instructions" }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/server/assistant-handler.server", () => ({ handleAssistantPost: mocks.handleAssistantPost }));
import { createFloVoice } from "./flo-voice.server";

function mockAssistantReply(text: string) {
  return ({ request }: { request: Request }) =>
    request.json().then((body) => {
      const originalMessages = ((body as { messages?: UIMessage[] }).messages ?? []) as UIMessage[];
      const stream = createUIMessageStream({
        originalMessages,
        execute: ({ writer }) => {
          const id = "reply-1";
          writer.write({ type: "start" });
          writer.write({ type: "text-start", id });
          writer.write({ type: "text-delta", id, delta: text });
          writer.write({ type: "text-end", id });
          writer.write({ type: "finish" });
        },
      });
      return createUIMessageStreamResponse({ stream });
    });
}
describe("public voice isolation", () => {
  it("resumes saved TRY business history so voice continues the same assistant", async () => {
    mocks.resolveTrial.mockResolvedValue({ session: { name: "Iyashi Clinics", instructions: "Iyashi verified business facts" } });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { messages: [
      { role: "user", parts: [{ type: "text", text: "TRY IVY" }] },
      { role: "assistant", parts: [{ type: "text", text: "Private clinic details" }] },
    ] } }) });
    const voice = await createFloVoice("visitor_1234567890123456", "voice-check");
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith("assistant_conversations");
    expect(voice.history.some(m => m.role === "assistant")).toBe(true);
    expect(mocks.resolveTrial).toHaveBeenCalledWith(expect.anything(), voice.history, "Website");
    expect(voice.persona).toContain("Iyashi verified business facts");
    expect(voice.persona).not.toContain("Fictional Aura sample instructions");
  });
  it("keeps the hypothetical sample facts when no specific business is active", async () => {
    mocks.resolveTrial.mockResolvedValue({ session: null });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { messages: [] } }) });
    const voice = await createFloVoice("visitor_1234567890123456", "voice-default");
    expect(voice.persona).toContain("Fictional Aura sample instructions");
  });
  it("resumes seamlessly after a reconnect without repeating the greeting and merges unpersisted turns", async () => {
    mocks.resolveTrial.mockResolvedValue({
      session: { name: "Hanvi's Kondapur Dental Hospital", instructions: "Hanvi verified facts" },
    });
    mocks.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { messages: [] } }),
    });
    const voice = await createFloVoice("visitor_1234567890123456", "voice-resume", "hanvi", {
      resume: true,
      resumeTranscript: [
        { role: "assistant", text: "Hi, I'm Mirai...", start_ms: 0, end_ms: 1000 },
        { role: "user", text: "I want an appointment for tomorrow", start_ms: 1100, end_ms: 2500 },
      ],
    });
    expect(voice.history).toHaveLength(2);
    expect(voice.openingInstructions).toContain("Do NOT repeat your welcome greeting");
    expect(voice.openingInstructions).toContain("continue helping with their latest request");
    expect(voice.persona).toContain("IMMEDIATELY match whatever language the caller speaks");
    expect(voice.persona).toContain("NEVER translate it back to English");
  });
  it("forwards all earlier live-voice turns to the backend on first delegation so name/time are never re-asked", async () => {
    mocks.resolveTrial.mockResolvedValue({
      session: { name: "Hanvi's Kondapur Dental Hospital", instructions: "Hanvi verified facts" },
    });
    mocks.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { messages: [] } }),
    });
    const receivedBatches: UIMessage[][] = [];
    mocks.handleAssistantPost.mockImplementation(async ({ request }: { request: Request }) => {
      const cloned = request.clone();
      const body = (await cloned.json()) as { messages: UIMessage[] };
      receivedBatches.push(body.messages);
      return mockAssistantReply("మీ అపాయింట్మెంట్ రిక్వెస్ట్ నమోదైంది చిరంజీవి గారు.")({ request });
    });

    const voice = await createFloVoice("visitor_1234567890123456", "voice-telugu", "hanvi");
    const fragments = [
      { role: "assistant" as const, text: "Hi, I'm Mirai...", start_ms: 0, end_ms: 1000 },
      {
        role: "user" as const,
        text: "నాకు డాక్టర్ అపాయింట్మెంట్ ఈరోజు ఈవినింగ్ 5 PM కి కావాలి",
        start_ms: 1100,
        end_ms: 2500,
      },
      { role: "assistant" as const, text: "మీ పేరు చెప్తారా?", start_ms: 2600, end_ms: 3200 },
      { role: "user" as const, text: "హా నా పేరు చిరంజీవి", start_ms: 3300, end_ms: 4100 },
      { role: "assistant" as const, text: "మీ ఫోన్ నంబర్ చెప్పగలరా?", start_ms: 4200, end_ms: 5000 },
      {
        role: "user" as const,
        text: "హా నా ఫోన్ నెంబర్ నైన్ నైన్ ఎయిట్ ఎయిట్ ఎయిట్ సెవెన్ సెవెన్ సెవెన్ సిక్స్ సిక్స్",
        start_ms: 5100,
        end_ms: 7000,
      },
      // Live voice filler spoken right as delegation triggered:
      { role: "assistant" as const, text: "బాగుంది, ఒకసారి చెక్ చేస్తాను.", start_ms: 7100, end_ms: 7800 },
    ];

    const reply1 = await voice.answer(fragments, new AbortController().signal, "del-1");
    expect(reply1).toContain("చిరంజీవి");
    expect(receivedBatches).toHaveLength(1);
    const firstTexts = receivedBatches[0]!.map((m) =>
      `${m.role}:${m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}`,
    );
    // Leading greeting and trailing filler are excluded; ALL 3 caller turns (time, name, phone) are present!
    expect(firstTexts).toEqual([
      "user:నాకు డాక్టర్ అపాయింట్మెంట్ ఈరోజు ఈవినింగ్ 5 PM కి కావాలి",
      "assistant:మీ పేరు చెప్తారా?",
      "user:హా నా పేరు చిరంజీవి",
      "assistant:మీ ఫోన్ నంబర్ చెప్పగలరా?",
      "user:హా నా ఫోన్ నెంబర్ నైన్ నైన్ ఎయిట్ ఎయిట్ ఎయిట్ సెవెన్ సెవెన్ సెవెన్ సిక్స్ సిక్స్",
    ]);

    // Subsequent delegation after live model speaks the confirmation should not duplicate turns.
    fragments.push(
      { role: "assistant", text: "మీ అపాయింట్మెంట్ రిక్వెస్ట్ నమోదైంది.", start_ms: 8000, end_ms: 9000 },
      { role: "user", text: "లొకేషన్ పంపగలరా?", start_ms: 9100, end_ms: 9800 },
    );
    await voice.answer(fragments, new AbortController().signal, "del-2");
    expect(receivedBatches).toHaveLength(2);
    const secondRoles = receivedBatches[1]!.map((m) => m.role);
    expect(secondRoles).toEqual(["user", "assistant", "user", "assistant", "user", "assistant", "user"]);
  });

  it("restricts clinic-scoped voice persona to that clinic and enables marketplace delegation on common voice", async () => {
    mocks.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { messages: [] } }),
    });

    mocks.resolveTrial.mockResolvedValueOnce({ session: null, scoped: false });
    const commonVoice = await createFloVoice("visitor_1234567890123456", "voice-market");
    expect(commonVoice.persona).toContain("Discovering and looking up any onboarded clinic");
    expect(commonVoice.persona).toContain("asks which clinics are available");

    mocks.resolveTrial.mockResolvedValueOnce({
      session: { name: "Hanvi's Kondapur Dental Hospital", instructions: "Hanvi verified facts" },
      scoped: true,
    });
    const scopedVoice = await createFloVoice("visitor_1234567890123456", "voice-scoped", "hanvi");
    expect(scopedVoice.persona).toContain("Stay strictly within Hanvi's Kondapur Dental Hospital");
    expect(scopedVoice.persona).not.toContain("business switching");
    expect(scopedVoice.persona).not.toContain("says TRY");
  });
});