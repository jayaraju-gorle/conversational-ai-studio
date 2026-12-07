import { afterEach, describe, expect, it, vi } from "vitest";

const floMock = vi.hoisted(() => ({
  createFloVoice: vi.fn(),
}));

vi.mock("./server/flo-voice.server", () => ({
  createFloVoice: floMock.createFloVoice,
}));

import { bindLiveConnection, type LiveSocket } from "./live-relay.server";

function createFakeSocket() {
  let readyState = 1;
  const sent: string[] = [];
  const messageHandlers: Array<(data: unknown) => void> = [];
  const closeHandlers: Array<(...args: unknown[]) => void> = [];
  const errorHandlers: Array<() => void> = [];

  const socket: LiveSocket = {
    get readyState() {
      return readyState;
    },
    send(data: string) {
      if (typeof data !== "string") {
        throw new TypeError("Socket send requires string payload");
      }
      sent.push(data);
    },
    close() {
      readyState = 3;
    },
    onMessage(handler) {
      messageHandlers.push(handler);
    },
    onClose(handler) {
      closeHandlers.push(handler as (...args: unknown[]) => void);
    },
    onError(handler) {
      errorHandlers.push(handler);
    },
  };

  return {
    socket,
    sent,
    triggerMessage(payload: unknown) {
      const str = typeof payload === "string" ? payload : JSON.stringify(payload);
      for (const h of messageHandlers) h(str);
    },
    triggerClose(...args: unknown[]) {
      readyState = 3;
      for (const h of closeHandlers) h(...args);
    },
    triggerError() {
      for (const h of errorHandlers) h();
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("live-relay reliability", () => {
  it("handles unexpected gateway CloseEvent cleanly without sending non-string payloads", async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    floMock.createFloVoice.mockResolvedValue({
      persona: "Mirai persona",
      mapUrl: null,
      openingInstructions: "Hello!",
      history: [],
      persist,
      answer: vi.fn().mockResolvedValue("Ok"),
    });

    const browser = createFakeSocket();
    const gateway = createFakeSocket();
    const tasks: Promise<unknown>[] = [];

    bindLiveConnection(
      browser.socket,
      {
        baseURL: "https://ai.gateway.lovable.dev/v1",
        key: "test-key",
        liveModel: "openai/gpt-live-1",
        backendModel: "openai/gpt-6-astra",
        flo: true,
      },
      { waitUntil: (p) => tasks.push(p) },
      async () => gateway.socket,
    );

    // Heartbeat arriving before gateway connects should be ignored rather than killing startup.
    browser.triggerMessage({ type: "gateway.heartbeat" });
    browser.triggerMessage({
      type: "app.start",
      sdp: "v=0\r\n",
      visitorId: "visitor_1234567890123456",
    });

    await Promise.all(tasks);
    tasks.length = 0;

    // Simulate Cloudflare Worker CloseEvent passed as first argument to close listener.
    gateway.triggerClose({ type: "close", code: 1006, wasClean: false });
    await Promise.all(tasks);

    const parsed = browser.sent.map((raw) => JSON.parse(raw) as { type: string; reason?: string });
    expect(parsed).toContainEqual({
      type: "gateway.session.closing",
      reason: "gateway_disconnected",
    });
    expect(persist).toHaveBeenCalledTimes(1);
    expect(browser.socket.readyState).toBe(3);
  });

  it("recovers gracefully in-call when a single flo backend delegation fails instead of disconnecting", async () => {
    vi.useFakeTimers();
    const persist = vi.fn().mockResolvedValue(undefined);
    const answer = vi.fn().mockRejectedValue(new Error("Transient upstream timeout"));
    floMock.createFloVoice.mockResolvedValue({
      persona: "Mirai persona",
      mapUrl: null,
      openingInstructions: "Hello!",
      history: [],
      persist,
      answer,
    });

    const browser = createFakeSocket();
    const gateway = createFakeSocket();
    const tasks: Promise<unknown>[] = [];

    bindLiveConnection(
      browser.socket,
      {
        baseURL: "https://ai.gateway.lovable.dev/v1",
        key: "test-key",
        liveModel: "openai/gpt-live-1",
        backendModel: "openai/gpt-6-astra",
        flo: true,
      },
      { waitUntil: (p) => tasks.push(p) },
      async () => gateway.socket,
    );

    browser.triggerMessage({
      type: "app.start",
      sdp: "v=0\r\n",
      visitorId: "visitor_1234567890123456",
    });
    await Promise.all(tasks);
    tasks.length = 0;

    gateway.triggerMessage({ type: "gateway.session.created", session: { id: "sess-1" } });
    gateway.triggerMessage({
      type: "session.input_transcript.delta",
      delta: "Book appointment tomorrow",
      start_ms: 100,
      end_ms: 900,
    });
    gateway.triggerMessage({
      type: "session.delegation.created",
      delegation: { id: "del-1", target: "client" },
    });

    await vi.advanceTimersByTimeAsync(350);
    await Promise.all(tasks);

    // Call remains open (did NOT send session.close) and delivered a natural recovery prompt.
    const gatewayEvents = gateway.sent.map(
      (raw) => JSON.parse(raw) as { type: string; content?: string },
    );
    expect(gatewayEvents.some((e) => e.type === "session.close")).toBe(false);
    expect(
      gatewayEvents.some(
        (e) =>
          e.type === "session.commentary.append" &&
          typeof e.content === "string" &&
          e.content.includes("brief hiccup"),
      ),
    ).toBe(true);
    expect(browser.socket.readyState).toBe(1);
  });

  it("clears the startup-message timer as soon as app.start arrives and opens the gateway in parallel with DB loading", async () => {
    vi.useFakeTimers();
    let resolveFlo!: (value: unknown) => void;
    floMock.createFloVoice.mockReturnValue(
      new Promise((resolve) => {
        resolveFlo = resolve;
      }),
    );

    const browser = createFakeSocket();
    const gateway = createFakeSocket();
    const connectSpy = vi.fn().mockResolvedValue(gateway.socket);
    const tasks: Promise<unknown>[] = [];

    bindLiveConnection(
      browser.socket,
      {
        baseURL: "https://ai.gateway.lovable.dev/v1",
        key: "test-key",
        liveModel: "openai/gpt-live-1",
        backendModel: "openai/gpt-6-astra",
        flo: true,
      },
      { waitUntil: (p) => tasks.push(p) },
      connectSpy,
    );

    browser.triggerMessage({
      type: "app.start",
      sdp: "v=0\r\n",
      visitorId: "visitor_1234567890123456",
    });

    // Gateway WebSocket connect starts immediately in parallel, even while Supabase/createFloVoice is still pending.
    expect(connectSpy).toHaveBeenCalledTimes(1);

    // Advance 7s (past the old 5s startTimer) — should NOT time out with "Voice startup message timed out".
    await vi.advanceTimersByTimeAsync(7_000);
    expect(browser.sent).toEqual([]);
    expect(browser.socket.readyState).toBe(1);

    resolveFlo({
      persona: "Mirai persona",
      mapUrl: null,
      openingInstructions: "Hello!",
      history: [],
      persist: vi.fn().mockResolvedValue(undefined),
      answer: vi.fn().mockResolvedValue("Ok"),
    });
    await Promise.all(tasks);

    const started = gateway.sent.map((raw) => JSON.parse(raw) as { type: string });
    expect(started.some((e) => e.type === "session.start")).toBe(true);
  });
});
