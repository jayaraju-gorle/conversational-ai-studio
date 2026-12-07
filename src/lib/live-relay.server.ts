import { ASSISTANT_VOICE_MODEL, ASSISTANT_VOICE_NAME } from "./assistant-voice-config";
import { createOpenAI } from "@ai-sdk/openai";
import { stepCountIs, streamText, tool, type ModelMessage } from "ai";
import process from "node:process";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { SCENARIOS } from "./catalog";
import { createFloVoice } from "./server/flo-voice.server";
import { extractUrls, stripUrlsForSpeech, type VoiceFragment } from "./flo-voice";

export type LiveConfig = {
  baseURL: string;
  key: string;
  liveModel: string;
  backendModel: string;
  openingInstructions?: string;
  persona?: string;
  flo?: boolean;
};

// Fill from co-loaded knowledge: the gateway URL, the Live model and the resolved chat model.
const liveSettings = {
  baseURL: "https://ai.gateway.lovable.dev/v1",
  liveModel: ASSISTANT_VOICE_MODEL,
  backendModel: "openai/gpt-6-astra",
};

export const LIVE_VOICES = ["marin", "cedar", "gleam", "meridian", "willow", "vesper"];

async function verifyToken(token: string): Promise<boolean> {
  if (!token || token.split(".").length !== 3) return false;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return false;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  return !error && !!data?.claims?.sub;
}

export type LiveSocket = {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onMessage(handler: (data: unknown) => void): void;
  onClose(handler: () => void): void;
  onError(handler: () => void): void;
};

export type LiveExecutionContext = { waitUntil(task: Promise<unknown>): void };
export type LiveConnector = (
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) => Promise<LiveSocket>;

type WorkerSocket = WebSocket & { accept(): void };
declare const WebSocketPair: { new (): { 0: WorkerSocket; 1: WorkerSocket } };
type Transcript = {
  role: "user" | "assistant";
  text: string;
  start_ms: number;
  end_ms: number;
  listeningSound: boolean;
};
type ProviderEvent = {
  type: string;
  client_event_id?: string;
  error?: { client_event_id?: string; message?: string };
  session?: { id: string };
  delta?: string;
  start_ms?: number;
  end_ms?: number;
  offset_ms?: number;
  delegation?: { id: string; target: string };
};

export function getLiveConfig(): LiveConfig {
  const config: LiveConfig = {
    ...liveSettings,
    key: process.env["LOVABLE_API_KEY"] ?? "",
  };
  if ([config.baseURL, config.key, config.liveModel, config.backendModel].some((value) => !value)) {
    throw new Error("Missing Live relay configuration");
  }
  return config;
}

function gatewayAPIBase(baseURL: string) {
  return `${baseURL.replace(/\/+$/, "").replace(/\/v1$/, "")}/v1`;
}

async function gatewayRejection(response: Response) {
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.slice(0, 300) : "";
  return new Error(message || `Voice gateway rejected the connection (${response.status})`);
}

export function validateLiveUpgrade(
  request: Request,
  options: { allowMissingOrigin?: boolean } = {},
): Response | null {
  const origin = request.headers.get("origin");
  if (origin === null ? !options.allowMissingOrigin : origin !== new URL(request.url).origin) {
    return new Response("Voice connection origin rejected", { status: 403 });
  }
  if (request.method !== "GET" || request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response("WebSocket required", { status: 426 });
  }
  return null;
}

function workerSocket(socket: WorkerSocket): LiveSocket {
  return {
    get readyState() {
      return socket.readyState;
    },
    send: (data) => socket.send(data),
    close: (code, reason) => socket.close(code, reason),
    onMessage: (handler) => socket.addEventListener("message", (event) => handler(event.data)),
    onClose: (handler) => socket.addEventListener("close", handler),
    onError: (handler) => socket.addEventListener("error", handler),
  };
}

export function handleLiveRequest(request: Request, flo = false): Response {
  const waitUntil = (request as Request & Partial<LiveExecutionContext>).waitUntil;
  if (!waitUntil) return new Response("Live runtime unavailable", { status: 503 });
  const config = getLiveConfig();
  config.flo = flo;
  const rejected = validateLiveUpgrade(request);
  if (rejected) return rejected;
  const pair = new WebSocketPair();
  pair[1].accept();
  bindLiveConnection(workerSocket(pair[1]), config, { waitUntil }, async (url, headers, signal) => {
    const response = await fetch(url, { headers: { ...headers, Upgrade: "websocket" }, signal });
    const socket = (response as Response & { webSocket?: WorkerSocket | null }).webSocket;
    if (!socket) throw await gatewayRejection(response);
    socket.accept();
    return workerSocket(socket);
  });
  const response: ResponseInit & { webSocket: WebSocket } = { status: 101, webSocket: pair[0] };
  return new Response(null, response);
}

function conversationInstructions(persona: string, language: string) {
  const lang =
    language && language !== "auto"
      ? `Speak in the language with ISO code "${language}".`
      : "Reply in the caller's language.";
  return `${persona}
${lang}
Speak naturally in brief replies. Ask a focused question when details are unclear.
Backchannel policy: Use moderate listening sounds without taking over.
Interruption policy: Stop your answer and listen when the user interrupts.
Delegation policy:
Backend tools: Careful reasoning about the caller's request.
Delegate to the backend when: The caller needs careful reasoning or multi-step details,
or a correction changes a question already being worked on.
Do not delegate to the backend when: Greeting, clarifying a question, or repeating
a still-current answer. Wait for the backend result before presenting its answer.`;
}

const studyScheduleInput = z
  .object({
    total_minutes: z.number().int().min(1).max(10_080),
    days: z.number().int().min(1).max(30),
  })
  .strict();

function planStudySchedule(args: z.infer<typeof studyScheduleInput>) {
  const daily = Math.floor(args.total_minutes / args.days);
  return {
    total_minutes: args.total_minutes,
    days: args.days,
    sessions: Array.from({ length: args.days }, (_, index) => ({
      day: index + 1,
      minutes: daily + (index < args.total_minutes % args.days ? 1 : 0),
    })),
  };
}

function isListeningSound(text: string) {
  const normalized = text.toLowerCase().replace(/[\s\p{Pd}]/gu, "");
  return /^(?:m+hm+|uhhuh)[.,!]*$/.test(normalized);
}

async function answerQuestion(
  messages: ModelMessage[],
  config: LiveConfig,
  correlation: { runID: string; sessionID: string | undefined; delegationID: string },
  signal: AbortSignal,
  consumeInput: () => void,
  onPlan: (plan: ReturnType<typeof planStudySchedule>) => void,
) {
  signal.throwIfAborted();
  const provider = createOpenAI({
    baseURL: gatewayAPIBase(config.baseURL),
    apiKey: config.key,
    headers: {
      "Lovable-API-Key": config.key,
      "X-Lovable-AIG-SDK": "vercel-ai-sdk",
    },
  });
  let responseCursor = 0;
  consumeInput();
  const result = streamText({
    model: provider.responses(config.backendModel),
    abortSignal: signal,
    maxRetries: 0,
    stopWhen: stepCountIs(50),
    includeRawChunks: true,
    prepareStep() {
      consumeInput();
      return { messages: [...messages] };
    },
    onStepFinish(step) {
      messages.push(...step.response.messages.slice(responseCursor));
      responseCursor = step.response.messages.length;
    },
    headers: {
      "X-Lovable-AIG-Run-ID": correlation.runID,
      "X-Lovable-AIG-Metadata": JSON.stringify({
        live_session_id: correlation.sessionID,
        delegation_id: correlation.delegationID,
      }),
    },
    providerOptions: {
      openai: {
        store: false,
        ...(config.backendModel !== "openai/chat-latest"
          ? {
              forceReasoning: true,
              reasoningEffort: "medium",
              reasoningSummary: "auto",
              include: ["reasoning.encrypted_content"],
            }
          : {}),
      },
    },
    system:
      `Help a spoken voice agent answer the latest caller request. Agent persona: ${config.persona ?? ""} ` +
      "Transcripts may be incomplete or corrected. Use the latest correction. " +
      "Continue from completed tool results; do not repeat completed actions. " +
      "Return verified facts and useful next steps in at most 150 words. " +
      "Ask for missing details instead of guessing. You have no tools.",
    messages,
  });
  let completed = false;
  let stepCompleted = false;
  let failed = false;
  // Drain through HTTP EOF so successful work is not recorded as cancelled by the Gateway.
  for await (const part of result.fullStream) {
    if (part.type === "start-step") stepCompleted = false;
    if (
      part.type === "raw" &&
      part.rawValue &&
      typeof part.rawValue === "object" &&
      "type" in part.rawValue
    ) {
      if (part.rawValue.type === "response.completed") stepCompleted = true;
      if (part.rawValue.type === "response.failed" || part.rawValue.type === "response.incomplete")
        failed = true;
    }
    if (part.type === "finish-step" && !stepCompleted) failed = true;
    if (part.type === "error" || part.type === "abort") failed = true;
    if (part.type === "finish") completed = part.finishReason === "stop";
  }
  signal.throwIfAborted();
  if (failed || !completed) throw new Error("The backend response did not complete");
  const answer = await result.text;
  if (!answer.trim()) throw new Error("The backend response had no answer");
  return answer;
}

function* commentaryChunks(content: string) {
  const encoder = new TextEncoder();
  let chunk = "";
  let bytes = 0;
  for (const [word] of content.matchAll(/\S+\s*|\s+/gu)) {
    // Chunks stay well inside the provider's per-append size limit.
    if (chunk && bytes + encoder.encode(word).length > 480) {
      yield chunk;
      chunk = "";
      bytes = 0;
    }
    for (const character of word) {
      const size = encoder.encode(character).length;
      if (bytes + size > 480) {
        yield chunk;
        chunk = "";
        bytes = 0;
      }
      chunk += character;
      bytes += size;
    }
  }
  if (chunk) yield chunk;
}

export function bindLiveConnection(
  browser: LiveSocket,
  configuration: LiveConfig,
  execution: LiveExecutionContext,
  connect: LiveConnector,
): void {
  let config: LiveConfig = { ...configuration };
  let startOptions = { token: "", voice: ASSISTANT_VOICE_NAME, language: "auto" };
  const runID = crypto.randomUUID();
  const setupAbort = new AbortController();
  let gateway: LiveSocket | undefined;
  let sessionID: string | undefined;
  let starting = false;
  let closing = false;
  let finished = false;
  let flo: Awaited<ReturnType<typeof createFloVoice>> | undefined;
  let visitor: unknown;
  let clinicId: string | undefined;
  let resumeSession = false;
  let resumeTranscript: VoiceFragment[] | undefined;
  let revision = 0;
  let task: AbortController | undefined;
  const pendingDelegations: Array<{
    event: ProviderEvent;
    plan?: ReturnType<typeof planStudySchedule>;
  }> = [];
  let completedDelegation: (typeof pendingDelegations)[number] | undefined;
  const backendMessages: ModelMessage[] = [];
  let transcriptCursor = 0;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let startupTimer: ReturnType<typeof setTimeout> | undefined;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let finishDrain: (() => void) | undefined;
  let browserReady = false;
  let greetingRequested = false;
  let greetingCommand: { id: string; type: "instructions" | "commentary" } | undefined;
  let greetingTimer: ReturnType<typeof setTimeout> | undefined;
  const startTimer = setTimeout(() => {
    emit({ type: "app.error", error: { message: "Voice startup message timed out" } });
    stop();
  }, 15_000);
  const transcripts: Transcript[] = [];
  const delegations = new Set<string>();

  function emit(event: object) {
    if (browser.readyState !== 1) return;
    try {
      browser.send(JSON.stringify(event));
    } catch {
      stop();
    }
  }

  function close(socket?: LiveSocket) {
    if (!socket || socket.readyState === 3) return;
    try {
      socket.close(1000, "Call ended");
    } catch {
      return;
    }
  }

  function clearGreeting() {
    clearTimeout(greetingTimer);
    greetingCommand = undefined;
  }

  function requestGreeting() {
    const content = (
      config.openingInstructions ??
      "Start the conversation now in your configured language and role. Give a brief greeting suited to this app's purpose, ask one relevant opening question, then listen."
    ).trim();
    if (!content || !browserReady || !sessionID || greetingRequested || closing) return;
    greetingRequested = true;
    if (new TextEncoder().encode(content).length > 480) {
      emit({
        type: "app.greeting.error",
        error: { message: "The opening instructions are too long" },
      });
      return;
    }
    greetingCommand = { id: crypto.randomUUID(), type: "instructions" };
    greetingTimer = setTimeout(() => {
      clearGreeting();
      emit({
        type: "app.greeting.error",
        error: { message: "The opening could not be confirmed" },
      });
    }, 10_000);
    gateway?.send(
      JSON.stringify({
        type: "session.instructions.append",
        event_id: greetingCommand.id,
        delegation_id: null,
        content,
      }),
    );
  }

  function discardPendingWork() {
    pendingDelegations.length = 0;
    completedDelegation = undefined;
    clearTimeout(restartTimer);
    task?.abort();
  }

  function finish(finalEvent?: string) {
    if (finished) return;
    finished = closing = true;
    const serializedFinal = typeof finalEvent === "string" ? finalEvent : undefined;
    clearTimeout(startTimer);
    clearTimeout(startupTimer);
    clearTimeout(closeTimer);
    clearTimeout(restartTimer);
    clearGreeting();
    discardPendingWork();
    setupAbort.abort();
    close(gateway);
    if (flo) {
      execution.waitUntil(
        flo
          .persist(transcripts)
          .catch((error) => {
            emit({
              type: "app.error",
              error: {
                message: error instanceof Error ? error.message : "Couldn't save the call.",
              },
            });
          })
          .finally(() => {
            if (serializedFinal && browser.readyState === 1) browser.send(serializedFinal);
            close(browser);
          }),
      );
    } else {
      if (serializedFinal && browser.readyState === 1) browser.send(serializedFinal);
      close(browser);
    }
    finishDrain?.();
  }

  function stop() {
    if (closing) return;
    closing = true;
    discardPendingWork();
    clearTimeout(startupTimer);
    clearTimeout(startTimer);
    clearGreeting();
    if (gateway?.readyState === 1) {
      execution.waitUntil(
        new Promise<void>((resolve) => {
          finishDrain = resolve;
        }),
      );
      closeTimer = setTimeout(finish, 15_000);
      try {
        gateway.send(JSON.stringify({ type: "session.close" }));
      } catch {
        finish();
      }
    } else {
      finish();
    }
  }

  function scheduleDelegation() {
    clearTimeout(restartTimer);
    if (closing || task || pendingDelegations.length === 0) return;
    restartTimer = setTimeout(() => {
      execution.waitUntil(runDelegation().catch(() => undefined));
    }, 300);
  }

  function deliverResult(
    delegationID: string,
    answer: string,
    plan?: ReturnType<typeof planStudySchedule>,
  ) {
    if (closing) return;
    if (gateway?.readyState !== 1) return stop();
    try {
      const urls = extractUrls(answer);
      const latestUserText = transcripts.filter((t) => t.role === "user").at(-1)?.text ?? "";
      if (
        !urls.length &&
        flo?.mapUrl &&
        /\b(?:google\s*maps?|map\s*link|location\s*link|directions?)\b/i.test(latestUserText)
      ) {
        urls.push(flo.mapUrl);
      }
      const spoken = urls.length
        ? `${stripUrlsForSpeech(answer)} Tell the caller in their current language that the clickable link has been placed in the chat. Do not read the URL aloud.`.trim()
        : answer;
      for (const content of commentaryChunks(spoken)) {
        gateway.send(
          JSON.stringify({
            type: "session.commentary.append",
            event_id: crypto.randomUUID(),
            delegation_id: delegationID,
            content,
          }),
        );
      }
      if (urls.length) emit({ type: "app.links", delegation_id: delegationID, urls });
      if (plan) emit({ type: "app.study_schedule.plan", delegation_id: delegationID, plan });
      completedDelegation = pendingDelegations.shift();
    } catch {
      stop();
    }
  }

  async function runDelegation() {
    const pending = pendingDelegations[0];
    const event = pending?.event;
    const id = event?.delegation?.id;
    if (!pending || !event || !id || closing || task) return;
    if (!transcripts.some(({ role, text }) => role === "user" && text.trim())) return;
    const controller = new AbortController();
    task = controller;
    let taskRevision = revision;
    try {
      const answer = flo
        ? await flo.answer(transcripts, controller.signal, id)
        : await answerQuestion(
            backendMessages,
            config,
            { runID, sessionID, delegationID: id },
            controller.signal,
            () => {
              const updates = transcripts.slice(transcriptCursor);
              if (updates.some(({ role, listeningSound }) => role === "user" && !listeningSound))
                delete pending.plan;
              backendMessages.push(...updates.map(({ role, text }) => ({ role, content: text })));
              transcriptCursor = transcripts.length;
              taskRevision = revision;
            },
            (plan) => {
              pending.plan = plan;
            },
          );
      if (closing || controller.signal.aborted) return;
      if (taskRevision !== revision) return;
      deliverResult(id, answer.trim(), pending.plan);
    } catch (error) {
      if (closing || controller.signal.aborted) return;
      if (flo) {
        console.error("Live voice backend turn failed", error);
        if (gateway?.readyState === 1 && taskRevision === revision) {
          deliverResult(
            id,
            "I had a brief hiccup checking that. Could you please repeat your last detail?",
          );
          return;
        }
        emit({
          type: "app.error",
          error: {
            message: error instanceof Error ? error.message : "The assistant could not reply.",
          },
        });
        stop();
        return;
      }
      backendMessages.push({
        role: "assistant",
        content:
          "The backend attempt failed. Completed tool results remain valid; verify uncertain external actions before any retry.",
      });
      if (taskRevision !== revision) return;
      deliverResult(
        id,
        "The backend could not finish the answer. Ask whether the user wants to try again.",
      );
    } finally {
      if (task === controller) task = undefined;
      scheduleDelegation();
    }
  }

  function queueDelegation(event: ProviderEvent) {
    pendingDelegations.push({ event });
    emit({ type: "app.delegation.pending", delegation_id: event.delegation?.id });
    scheduleDelegation();
  }

  function receiveGateway(data: unknown) {
    try {
      if (typeof data !== "string" || data.length > 1024 * 1024)
        throw new Error("Invalid voice event");
      const event: ProviderEvent = JSON.parse(data);
      if (event.type === "session.closed") return finish(data);
      if (browser.readyState === 1) browser.send(data);
      if (
        event.type === "gateway.session.closing" ||
        event.type === "gateway.error" ||
        event.type === "app.error"
      ) {
        return stop();
      }
      if (closing) return;
      if (event.type === "gateway.session.created") {
        sessionID = event.session?.id;
        clearTimeout(startupTimer);
        requestGreeting();
      }
      if (
        greetingCommand &&
        event.type === `session.${greetingCommand.type}.appended` &&
        event.client_event_id === greetingCommand.id
      ) {
        if (greetingCommand.type === "instructions") {
          greetingCommand = { id: crypto.randomUUID(), type: "commentary" };
          gateway?.send(
            JSON.stringify({
              type: "session.commentary.append",
              event_id: greetingCommand.id,
              delegation_id: null,
              content: "Begin the conversation now, following the instructions provided.",
            }),
          );
        } else {
          clearGreeting();
          emit({ type: "app.greeting.accepted" });
        }
      } else if (
        greetingCommand &&
        event.type === "error" &&
        event.error?.client_event_id === greetingCommand.id
      ) {
        clearGreeting();
        emit({
          type: "app.greeting.error",
          error: { message: event.error.message ?? "The opening was rejected" },
        });
      }
      if (
        event.type === "session.input_transcript.delta" ||
        event.type === "session.output_transcript.delta"
      ) {
        const role = event.type === "session.input_transcript.delta" ? "user" : "assistant";
        if (!event.delta) return;
        const listeningSound = role === "user" && Boolean(task) && isListeningSound(event.delta);
        transcripts.push({
          role,
          text: event.delta,
          start_ms: event.start_ms ?? 0,
          end_ms: event.end_ms ?? 0,
          listeningSound,
        });
        if (listeningSound) return;
        if (role === "user") {
          revision++;
          const offset = completedDelegation?.event.offset_ms;
          // Live has no transcript watermark; completed handoffs can receive late context.
          if (
            pendingDelegations.length === 0 &&
            completedDelegation &&
            typeof offset === "number" &&
            Number.isFinite(offset) &&
            offset >= 0 &&
            typeof event.start_ms === "number" &&
            Number.isFinite(event.start_ms) &&
            event.start_ms >= 0 &&
            event.start_ms <= offset
          ) {
            pendingDelegations.push(completedDelegation);
            completedDelegation = undefined;
          }
          if (pendingDelegations.length) {
            emit({
              type: "app.delegation.pending",
              delegation_id: pendingDelegations[0]?.event.delegation?.id,
            });
          }
        }
        scheduleDelegation();
      } else if (event.type === "session.delegation.created") {
        const id = event.delegation?.id;
        if (id && event.delegation?.target === "client" && !delegations.has(id)) {
          delegations.add(id);
          queueDelegation(event);
        }
      }
    } catch {
      emit({ type: "app.error", error: { message: "Invalid voice event or lost connection" } });
      stop();
    }
  }

  async function startSession(sdp: string) {
    if (closing || browser.readyState !== 1) return;
    clearTimeout(startTimer);
    if (!startupTimer) {
      startupTimer = setTimeout(() => {
        emit({ type: "app.error", error: { message: "Voice startup timed out" } });
        stop();
      }, 40_000);
    }

    let accepted: LiveSocket;
    if (config.flo) {
      // Load clinic/conversation context and open the Live Gateway WebSocket in parallel.
      const gatewayPromise = connect(
        new URL(`${gatewayAPIBase(config.baseURL)}/live/sessions`).href,
        {
          "Lovable-API-Key": config.key,
          "X-Lovable-AIG-SDK": "fetch",
          "X-Lovable-AIG-Run-ID": runID,
        },
        setupAbort.signal,
      );
      try {
        const [loadedFlo, openedGateway] = await Promise.all([
          createFloVoice(visitor, runID, clinicId, {
            resume: resumeSession,
            ...(resumeTranscript?.length ? { resumeTranscript } : {}),
          }),
          gatewayPromise,
        ]);
        flo = loadedFlo;
        config = { ...config, persona: flo.persona, openingInstructions: flo.openingInstructions };
        accepted = openedGateway;
      } catch (error) {
        void gatewayPromise.then((sock) => close(sock)).catch(() => undefined);
        throw error;
      }
    } else {
      if (!(await verifyToken(startOptions.token)))
        throw new Error("Please sign in to start a live call.");
      if (closing || browser.readyState !== 1) return;
      accepted = await connect(
        new URL(`${gatewayAPIBase(config.baseURL)}/live/sessions`).href,
        {
          "Lovable-API-Key": config.key,
          "X-Lovable-AIG-SDK": "fetch",
          "X-Lovable-AIG-Run-ID": runID,
        },
        setupAbort.signal,
      );
    }
    if (closing || browser.readyState !== 1) {
      close(accepted);
      return;
    }
    gateway = accepted;
    gateway.onMessage(receiveGateway);
    gateway.onClose(() => {
      if (!closing && !finished) {
        emit({
          type: "gateway.session.closing",
          reason: "gateway_disconnected",
        });
      }
      finish();
    });
    gateway.onError(() => {
      // A deliberate hang-up closes the gateway socket; that is not a failure.
      if (closing) return;
      emit({ type: "app.error", error: { message: "Voice gateway connection failed" } });
      stop();
    });
    gateway.send(
      JSON.stringify({
        type: "session.start",
        session: {
          model: config.liveModel,
          instructions: flo
            ? flo.persona
            : conversationInstructions(config.persona ?? "", startOptions.language),
          audio: { output: { voice: startOptions.voice } },
          delegation: { type: "client" },
          ...(flo
            ? {
                input: flo.history
                  .slice(-6)
                  .map((m) => ({
                    role: m.role === "assistant" ? "assistant" : "user",
                    content: [
                      {
                        type: m.role === "assistant" ? "output_text" : "input_text",
                        text: m.parts
                          .map((p) => (p.type === "text" ? p.text : ""))
                          .join("")
                          .slice(0, 800),
                      },
                    ],
                  }))
                  .filter((m) => m.content[0]?.text),
              }
            : {}),
        },
        transport: { type: "webrtc", sdp },
      }),
    );
  }

  browser.onMessage((data) => {
    try {
      if (typeof data !== "string" || data.length > 64 * 1024)
        throw new Error("Invalid client message");
      const event = JSON.parse(data);
      if (event.type === "session.close") return stop();
      if (closing) return;
      if (!gateway) {
        if (event.type === "gateway.heartbeat") return;
        if (
          starting ||
          event.type !== "app.start" ||
          typeof event.sdp !== "string" ||
          !event.sdp.trim()
        ) {
          throw new Error("Voice startup message required");
        }
        starting = true;
        clearTimeout(startTimer);
        visitor = event.visitorId;
        clinicId =
          typeof event.clinicId === "string" && event.clinicId.trim()
            ? event.clinicId.trim().slice(0, 160)
            : undefined;
        resumeSession = event.resume === true;
        resumeTranscript = Array.isArray(event.resumeTranscript)
          ? event.resumeTranscript
              .slice(-20)
              .filter(
                (item: unknown): item is VoiceFragment =>
                  Boolean(item) &&
                  typeof item === "object" &&
                  ((item as { role?: unknown }).role === "user" ||
                    (item as { role?: unknown }).role === "assistant") &&
                  typeof (item as { text?: unknown }).text === "string",
              )
              .map((item: VoiceFragment) => ({
                role: item.role,
                text: item.text.slice(0, 1000),
                start_ms: Number(item.start_ms) || 0,
                end_ms: Number(item.end_ms) || 0,
              }))
          : undefined;
        const scenario = SCENARIOS.find((x) => x.id === event.scenario) ?? SCENARIOS[0];
        const persona =
          typeof event.persona === "string" && event.persona.trim()
            ? event.persona.slice(0, 50000)
            : (scenario?.prompt ?? "");
        config = { ...config, persona: persona.replace(/Reply in the user's language\./, "") };
        startOptions = {
          token: typeof event.token === "string" ? event.token : "",
          voice: LIVE_VOICES.includes(event.voice) ? event.voice : ASSISTANT_VOICE_NAME,
          language: config.flo
            ? "auto"
            : typeof event.language === "string"
              ? event.language.slice(0, 8)
              : "auto",
        };
        execution.waitUntil(
          startSession(event.sdp).catch((error) => {
            if (!closing)
              emit({
                type: "app.error",
                error: { message: error instanceof Error ? error.message : "Voice startup failed" },
              });
            stop();
          }),
        );
        return;
      }
      if (event.type === "app.ready") {
        browserReady = true;
        requestGreeting();
        return;
      }
      if (event.type !== "gateway.heartbeat") {
        throw new Error("Unsupported client event");
      }
      if (gateway.readyState !== 1) return stop();
      gateway.send(data);
    } catch {
      emit({
        type: "app.error",
        error: { message: "Voice connection could not be started or continued" },
      });
      stop();
    }
  });
  browser.onClose(stop);
  browser.onError(stop);
}
