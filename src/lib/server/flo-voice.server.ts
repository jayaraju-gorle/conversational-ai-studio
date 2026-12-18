import { DefaultChatTransport, readUIMessageStream, type UIMessage } from "ai";
import { handleAssistantPost } from "@/lib/server/assistant-handler.server";
import { publicAssistantInstructions } from "@/lib/server/public-clinic.server";
import { publicTrialHistory } from "@/lib/public-clinic-demo";
import { webAssistantGreeting, WEB_GREETING_RULES } from "@/lib/web-assistant";
import { resolveTrial } from "@/lib/server/clinic-mode.server";
import { ASSISTANT_SPEECH_RULES } from "@/lib/assistant-speech";
import {
  extractUrls,
  formatSharedLinksMarkdown,
  stripUrlsForSpeech,
  validFloVisitor,
  voiceMessages,
  type VoiceFragment,
} from "@/lib/flo-voice";

function normalizeTurnText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

function mergeResumeTranscript(
  history: UIMessage[],
  resumeTranscript: VoiceFragment[] | undefined,
  runId: string,
): UIMessage[] {
  if (!resumeTranscript?.length) return history;
  const resumed = voiceMessages(resumeTranscript, `${runId}-resume`);
  if (!resumed.length) return history;
  const merged = [...history];
  for (const turn of resumed) {
    const text = turn.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    const normalized = normalizeTurnText(text);
    if (!normalized) continue;
    const tail = merged.slice(-4);
    const alreadyPresent = tail.some(
      (existing) =>
        existing.role === turn.role &&
        normalizeTurnText(
          existing.parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
        ) === normalized,
    );
    if (!alreadyPresent) merged.push(turn);
  }
  return merged;
}

export async function createFloVoice(
  visitorId: unknown,
  runId: string,
  clinicId?: string,
  options?: { resume?: boolean; resumeTranscript?: VoiceFragment[] },
) {
  if (!validFloVisitor(visitorId)) throw new Error("Invalid conversation identity.");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db
    .from("assistant_conversations")
    .select("messages")
    .eq("visitor_id", visitorId)
    .maybeSingle();
  if (error) throw new Error("Couldn't load your conversation.");
  const savedHistory = publicTrialHistory(
    (Array.isArray(data?.messages) ? data.messages : []) as unknown as UIMessage[],
  );
  const history = mergeResumeTranscript(savedHistory, options?.resumeTranscript, runId);
  const initial = [...history];
  const answered = new Map<string, { text: string; answer: string }>();
  const sharedUrls = new Set<string>();
  let syncedTurnCursor = 0;
  const trial = clinicId
    ? await resolveTrial(db, history, "Website", undefined, clinicId)
    : await resolveTrial(db, history, "Website");
  if (clinicId && (trial.notice || !trial.session)) {
    throw new Error(
      trial.notice || "This clinic's voice assistant is currently pending approval.",
    );
  }
  const instructions = trial.session?.instructions ?? (await publicAssistantInstructions(db));
  const mapUrl =
    extractUrls(instructions).find((u) =>
      /(?:google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(u),
    ) ?? null;
  const isScopedClinic = Boolean(clinicId);
  const delegationPolicy = isScopedClinic
    ? `Backend tools: Verified knowledge for ${trial.session?.name ?? "this clinic"}, sending clickable Google Maps links to chat, and appointment requests strictly for ${trial.session?.name ?? "this clinic"}.
Delegate to the backend when: The caller asks any question about ${trial.session?.name ?? "this clinic"}, asks for a Google Maps link or directions (ONLY the backend can place clickable links in the chat — never try to speak a URL), requests an appointment, or corrects details. Always use the backend's verified result and never claim an action succeeded without it. Stay strictly within ${trial.session?.name ?? "this clinic"} — never look up, recommend, or book appointments at any other clinic.`
    : `Backend tools: Discovering and looking up any onboarded clinic, shared Mirai knowledge, sending clickable Google Maps links to chat, business switching, consent-based contact capture, and appointment requests for any onboarded clinic.
Delegate to the backend when: The caller asks which clinics are available, mentions any clinic or doctor name, asks to book an appointment at any clinic, asks any product or business question, asks for a Google Maps link or directions (ONLY the backend can place clickable links in the chat — never try to speak a URL), says TRY followed by a business code (such as AURA), says EXIT, shares contact details, or corrects details. Always use the backend's current assistant and verified result. Never claim an action succeeded without it. After TRY or selecting a clinic, continue with the clinic resolved by the backend; EXIT restores Mirai.`;
  const persona = `${stripUrlsForSpeech(instructions)}
VOICE CHANNEL: Start in English for the initial greeting, then IMMEDIATELY match whatever language the caller speaks or requests (such as Telugu, Hindi, Tamil, Kannada, Marathi, or English). If the caller speaks Telugu or any other language — or asks you to speak in that language — switch right away and converse naturally and fluently in that language. When the backend returns a reply in the caller's language, speak it aloud in that exact same language and NEVER translate it back to English. NEVER refuse to switch languages and NEVER say "let's continue in English" or "I'll need to continue in English". Keep spoken replies to one or two sentences. Never ask which doctor or professional the caller wants when only one (or none) is listed, and never re-ask for a name, date/time, or phone number the caller already gave earlier in the call. ${ASSISTANT_SPEECH_RULES}
Backchannel policy: Moderate listening sounds without taking over.
Interruption policy: Stop speaking and listen when interrupted; keep completed actions.
Delegation policy:
${delegationPolicy}
Do not delegate to the backend when: Giving a brief greeting, listening, or asking the caller to repeat unclear speech.
${WEB_GREETING_RULES}`;

  const lastRole = history.at(-1)?.role;
  const openingInstructions = options?.resume
    ? lastRole === "user"
      ? "The voice connection briefly reconnected while the caller was waiting for your reply. Do NOT repeat your welcome greeting. Briefly apologize for the quick pause and immediately continue helping with their latest request in their language."
      : "The voice connection briefly reconnected. Do NOT repeat your welcome greeting. Briefly say 'Sorry about that brief pause, please go ahead' and listen."
    : webAssistantGreeting(trial.session?.name ?? null) +
      " Say only this brief greeting, then listen.";

  return {
    persona,
    mapUrl,
    openingInstructions,
    history,
    async persist(fragments: VoiceFragment[]) {
      if (!fragments.length) return;
      const messages = [...initial, ...voiceMessages(fragments, runId)];
      const tools = history
        .slice(initial.length)
        .flatMap((m) => m.parts.filter((p) => p.type.startsWith("tool-")));
      const lastAssistant = messages.filter((m) => m.role === "assistant").at(-1);
      if (lastAssistant) {
        if (sharedUrls.size) {
          lastAssistant.parts.push({
            type: "text",
            text: `\n\n${formatSharedLinksMarkdown([...sharedUrls])}`,
          });
        }
        lastAssistant.parts.push(...tools);
      }
      const { error } = await db.from("assistant_conversations").upsert(
        {
          visitor_id: visitorId,
          messages: messages as never,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "visitor_id" },
      );
      if (error) throw new Error("Couldn't save the voice conversation.");
    },
    async answer(fragments: VoiceFragment[], signal: AbortSignal, delegationId: string) {
      const turns = voiceMessages(fragments, runId);
      // Locate the latest user utterance in the live transcript.
      let latestUserIndex = -1;
      for (let i = turns.length - 1; i >= 0; i--) {
        if (turns[i]?.role === "user") {
          latestUserIndex = i;
          break;
        }
      }
      const latest = latestUserIndex >= 0 ? turns[latestUserIndex] : undefined;
      if (!latest) throw new Error("Please repeat your question.");
      const latestText = latest.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
      const cached = answered.get(latest.id);
      if (cached?.text === latestText) return cached.answer;

      // Sync ALL preceding spoken turns from this live call that haven't been forwarded to the
      // backend yet (e.g. turns handled directly by the live voice model before its first tool
      // delegation) so the backend never forgets the caller's name, date/time, or phone number.
      if (latestUserIndex >= syncedTurnCursor) {
        for (let i = syncedTurnCursor; i <= latestUserIndex; i++) {
          const turn = turns[i];
          if (!turn) continue;
          const turnText = turn.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();
          if (!turnText) continue;
          // Skip a leading assistant turn if history is empty (greeting) or already ends with an
          // authoritative backend assistant reply (preserving its tool results without duplication).
          if (
            turn.role === "assistant" &&
            (history.length === 0 || history.at(-1)?.role === "assistant")
          ) {
            continue;
          }
          history.push(turn);
        }
        syncedTurnCursor = latestUserIndex + 1;
      } else {
        // A late transcript correction for an already-synced user turn retains completed tool
        // results rather than truncating history or replaying earlier actions.
        history.push({ ...latest, id: `${latest.id}-correction-${crypto.randomUUID()}` });
      }

      const attemptBackend = async (): Promise<UIMessage | undefined> => {
        const transport = new DefaultChatTransport({
          api: "/api/public/assistant",
          body: { visitorId, ...(clinicId ? { clinicId } : {}) },
          fetch: async (_url, init) => {
            const request = new Request("https://assistant.internal/api/public/assistant", {
              ...init,
              signal,
              headers: {
                "Content-Type": "application/json",
                "X-Lovable-AIG-Run-ID": runId,
                "X-Lovable-AIG-Metadata": JSON.stringify({ delegation_id: delegationId }),
              },
            });
            return handleAssistantPost({ request, voice: true });
          },
        });
        const stream = await transport.sendMessages({
          trigger: "submit-message",
          chatId: visitorId,
          messageId: undefined,
          messages: [...history],
          abortSignal: signal,
        });
        let reply: UIMessage | undefined;
        for await (const message of readUIMessageStream({ stream, terminateOnError: true }))
          reply = message;
        return reply;
      };

      let reply: UIMessage | undefined;
      let lastError: unknown;
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        try {
          reply = await attemptBackend();
          if (reply) break;
        } catch (err) {
          lastError = err;
          if (signal.aborted || attempt === 1) break;
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 350);
            signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                resolve();
              },
              { once: true },
            );
          });
        }
      }

      signal.throwIfAborted();
      if (!reply) {
        if (lastError instanceof Error) throw lastError;
        throw new Error("The assistant could not finish its reply.");
      }
      history.push(reply);
      const rawText = reply.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
      const hasCompletedTool = reply.parts.some(
        (p) => p.type.startsWith("tool-") && "state" in p && p.state === "output-available",
      );
      const text = rawText.trim()
        ? rawText
        : hasCompletedTool
          ? "I've noted that down. Is there anything else I can help you with?"
          : "";
      if (!text.trim()) throw new Error("The assistant returned no reply.");
      for (const u of extractUrls(text)) sharedUrls.add(u);
      answered.set(latest.id, { text: latestText, answer: text });
      return text;
    },
  };
}
