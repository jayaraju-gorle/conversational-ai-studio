import { loadRecentCallContext, loadRecentWebContext } from "./phone-context.server";
import { convertToModelMessages, isStepCount, streamText, type UIMessage } from "ai";
import { publicAssistantInstructions } from "@/lib/server/public-clinic.server";
import { floTools } from "@/lib/server/flo.server";
import { floLanguageModel, loadFloModel, logFloTurn } from "@/lib/server/flo-model.server";
import { createLovableAiGatewayRunIdFetch } from "@/lib/server/run-id";
import { PUBLIC_SAMPLE_BUSINESS_ID, publicTrialHistory } from "@/lib/public-clinic-demo";
import {
  clinicAppointmentTools,
  MARKETPLACE_MULTI_CLINIC_RULES,
  marketplaceClinicTools,
  resolveTrial,
} from "@/lib/server/clinic-mode.server";
import {
  downloadWhatsAppAudio,
  transcribeWhatsAppAudio,
  UnsupportedVoiceNote,
} from "./whatsapp-audio.server";
import { loadWhatsAppMode } from "./whatsapp-mode.server";

// Mirai over WhatsApp: durable inbox processing, reply sending and delivery-status reconciliation.
type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
type Json = Record<string, unknown>;

const GATEWAY = "https://connector-gateway.lovable.dev/whatsapp";
const MAX_EVENT_ATTEMPTS = 15;
const MAX_REPLY_ATTEMPTS = 3;
const STUCK_SENDING_MS = 90_000;
const HISTORY_LIMIT = 40;
const REPLY_EXPIRY_MS = 15 * 60_000;

const WHATSAPP_INSTRUCTIONS = `

CHANNEL: WHATSAPP
- You are chatting on WhatsApp. Use WhatsApp formatting only (*bold*, _italic_, plain lists); never markdown links or headings.
- Write full links, e.g. https://conversationalaistudio.online/demo and https://conversationalaistudio.online/auth.
- The visitor's WhatsApp number is already known to us; don't ask for a phone number. Save it as their phone unless they give another one.`;

export const STATUS_RANK: Record<string, number> = { accepted: 0, sent: 1, delivered: 2, read: 3 };

/** Next stored status given a callback; older callbacks never downgrade delivered/read. */
export function nextStatus(current: string, incoming: string) {
  if (incoming === "failed") return (STATUS_RANK[current] ?? 0) >= 2 ? current : "failed";
  if (current === "failed") return current;
  return (STATUS_RANK[incoming] ?? -1) > (STATUS_RANK[current] ?? 0) ? incoming : current;
}

function keys() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const wa = process.env["WHATSAPP_API_KEY"];
  if (!lovable || !wa) throw new Error("WhatsApp is not configured");
  return { lovable, wa };
}

export async function sendWhatsAppText(to: string, body: string) {
  const { lovable, wa } = keys();
  const res = await fetch(`${GATEWAY}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovable}`,
      "X-Connection-Api-Key": wa,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: body.slice(0, 4000), preview_url: true },
    }),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false as const, error: `[${res.status}] ${text.slice(0, 1000)}` };
  const id = (JSON.parse(text) as { messages?: { id?: string }[] }).messages?.[0]?.id;
  return id
    ? { ok: true as const, id }
    : { ok: false as const, error: `No message id: ${text.slice(0, 500)}` };
}

/** Marks the inbound message read and shows "typing…" while the reply is generated.
 *  Dismissed when the reply is sent or after 25s. Best-effort: never throws. */
export async function sendTypingIndicator(messageId: string) {
  try {
    const { lovable, wa } = keys();
    const res = await fetch(`${GATEWAY}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovable}`,
        "X-Connection-Api-Key": wa,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        status: "read",
        message_id: messageId,
        typing_indicator: { type: "text" },
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok)
      console.error(
        "whatsapp typing indicator failed",
        res.status,
        (await res.text()).slice(0, 500),
      );
  } catch (e) {
    console.error("whatsapp typing indicator failed", e);
  }
}

/** Reassert typing when claimed work starts, then refresh before Meta's 25s expiry.
 * The receipt-time indicator alone can expire while the message waits for processing. */
export async function withWhatsAppTyping<T>(messageId: string, work: () => Promise<T>): Promise<T> {
  await sendTypingIndicator(messageId);
  let refreshing = false;
  const timer = setInterval(() => {
    if (refreshing) return;
    refreshing = true;
    void sendTypingIndicator(messageId).finally(() => {
      refreshing = false;
    });
  }, 20_000);
  try {
    return await work();
  } finally {
    clearInterval(timer);
  }
}

function value(payload: Json) {
  const entry = (payload["entry"] as Json[] | undefined)?.[0];
  const change = (entry?.["changes"] as Json[] | undefined)?.[0];
  return (change?.["value"] as Json | undefined) ?? {};
}

class Deferred extends Error {}

export async function handleMessages(db: Db, payload: Json) {
  const msgs = (value(payload)["messages"] as Json[] | undefined) ?? [];
  for (const m of msgs) {
    const id = String(m["id"] ?? "");
    const from = String(m["from"] ?? "").replace(/\D/g, "");
    if (!id || !from) continue;
    const type = String(m["type"] ?? "");
    const body =
      type === "text"
        ? String((m["text"] as Json | undefined)?.["body"] ?? "")
        : type === "button"
          ? String((m["button"] as Json | undefined)?.["text"] ?? "")
          : `[${type || "unsupported"} message]`;
    const ts = Number(m["timestamp"]);
    const { error } = await db
      .from("whatsapp_messages")
      .upsert(
        {
          wa_message_id: id,
          direction: "in",
          phone: from,
          body: body.slice(0, 4000),
          status: "received",
          message_type: type,
          media_id:
            type === "audio" ? String((m["audio"] as Json | undefined)?.["id"] ?? "") : null,
          media_mime_type:
            type === "audio" ? String((m["audio"] as Json | undefined)?.["mime_type"] ?? "") : null,
          transcription_state: type === "audio" ? "pending" : null,
          reply_state: "pending",
          provider_ts: Number.isFinite(ts) ? new Date(ts * 1000).toISOString() : null,
        },
        { onConflict: "wa_message_id", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(`inbound save failed: ${error.message}`);
  }
}

async function handleStatuses(db: Db, payload: Json) {
  const statuses = (value(payload)["statuses"] as Json[] | undefined) ?? [];
  for (const s of statuses) {
    const id = String(s["id"] ?? "");
    const status = String(s["status"] ?? "");
    if (!id || !status) continue;
    const { data: row, error } = await db
      .from("whatsapp_messages")
      .select("id,status,status_times,errors")
      .eq("wa_message_id", id)
      .eq("direction", "out")
      .maybeSingle();
    if (error) throw new Error(`status lookup failed: ${error.message}`);
    if (!row) throw new Deferred("awaiting outbound message record");
    const times = { ...((row.status_times as Json | null) ?? {}) };
    const ts = Number(s["timestamp"]);
    if (!times[status] && Number.isFinite(ts)) times[status] = new Date(ts * 1000).toISOString();
    const errs = s["errors"]
      ? [...((row.errors as unknown[]) ?? []), ...(s["errors"] as unknown[])]
      : row.errors;
    const { error: upErr } = await db
      .from("whatsapp_messages")
      .update({
        status: nextStatus(row.status, status),
        status_times: times as never,
        errors: errs as never,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    if (upErr) throw new Error(`status update failed: ${upErr.message}`);
  }
}

async function processEvent(
  db: Db,
  ev: { id: string; event: string; payload: unknown; attempts: number },
) {
  try {
    if (ev.event === "whatsapp.message") await handleMessages(db, ev.payload as Json);
    else if (ev.event === "whatsapp.status") await handleStatuses(db, ev.payload as Json);
    const { error } = await db
      .from("whatsapp_webhook_events")
      .update({ processed_at: new Date().toISOString(), processing_error: null })
      .eq("id", ev.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    const attempts = ev.attempts + 1;
    const giveUp = attempts >= MAX_EVENT_ATTEMPTS;
    await db
      .from("whatsapp_webhook_events")
      .update({
        attempts,
        processing_error: String((e as Error).message ?? e).slice(0, 1000),
        next_attempt_at: new Date(
          Date.now() + Math.min(attempts * 30_000, 30 * 60_000),
        ).toISOString(),
        ...(giveUp ? { processed_at: new Date().toISOString() } : {}),
      })
      .eq("id", ev.id);
    if (!(e instanceof Deferred)) console.error("whatsapp event failed", e);
  }
}

/** Handles fixed shortcuts; TRY/EXIT switching is resolved from history in replyTo. */
export async function routeMessage(
  db: Db,
  phone: string,
  body: string,
): Promise<{ text?: string }> {
  await db.from("clinic_whatsapp_sessions").delete().eq("phone", phone);
  // Customer-initiated handoff stays inside the normal durable reply/status path.
  // Never accept a caller-supplied destination or clinic identity.
  if (/^aura\s+map[.!?]?$/i.test(body.trim())) {
    const { data, error } = await db
      .from("clinics")
      .select("map_url")
      .eq("id", PUBLIC_SAMPLE_BUSINESS_ID)
      .maybeSingle();
    if (error) throw new Error("Couldn't load Aura's map link.");
    const url = typeof data?.map_url === "string" ? data.map_url.trim() : "";
    if (!url || !URL.canParse(url) || new URL(url).protocol !== "https:") {
      return {
        text: "Aura's illustrative map link isn't available right now. Aura is a fictional clinic for this live demonstration.",
      };
    }
    return {
      text: `Aura Health Clinic — illustrative demo location\n${url}\nThis is a sample location, not a real Aura clinic listing or directions to a real clinic.`,
    };
  }
  return {};
}

async function generateReply(
  db: Db,
  conversationId: string,
  history: UIMessage[],
  phone: string,
): Promise<{ text: string; toolParts: UIMessage["parts"] }> {
  const mode = await loadWhatsAppMode(db);
  const pinnedClinicId =
    mode.mode === "business" && mode.clinic_id && mode.clinic_id !== PUBLIC_SAMPLE_BUSINESS_ID
      ? mode.clinic_id
      : null;
  const trial = await resolveTrial(
    db,
    history,
    "WhatsApp",
    mode.mode === "business" ? mode.clinic_id : null,
  );
  if (trial.notice) return { text: trial.notice, toolParts: [] };
  history = trial.history;
  const { lovable } = keys();
  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const choice = await loadFloModel(db);
  const { model, providerOptions } = floLanguageModel(choice, lovable, runIdFetch.fetch);
  const started = Date.now();
  let firstToken: number | null = null;
  const log = { conversation_id: conversationId, channel: "WhatsApp", model: choice.id, started };
  try {
    const [callContext, webContext] = await Promise.all([
      loadRecentCallContext(db, phone),
      loadRecentWebContext(db, phone).catch(() => []),
    ]);
    const isMarketplace = !pinnedClinicId;
    const baseInstructions = trial.session
      ? trial.session.instructions
      : (await publicAssistantInstructions(db)) + WHATSAPP_INSTRUCTIONS;
    const activeTools = isMarketplace
      ? {
          save_lead: floTools(db, conversationId, "WhatsApp", phone).save_lead,
          ...marketplaceClinicTools(db, {
            channel: "WhatsApp",
            activeClinicId: trial.session?.id ?? PUBLIC_SAMPLE_BUSINESS_ID,
            fallbackPhone: phone,
            defaultProfessional: trial.session?.defaultProfessional ?? "",
          }),
        }
      : trial.session
        ? clinicAppointmentTools(
            db,
            trial.session.id,
            "WhatsApp",
            phone,
            trial.session.defaultProfessional ?? "",
          )
        : floTools(db, conversationId, "WhatsApp", phone);
    const result = streamText({
      model,
      instructions:
        baseInstructions + (isMarketplace ? `\n\n${MARKETPLACE_MULTI_CLINIC_RULES}` : ""),
      messages: await convertToModelMessages([
        ...callContext,
        ...webContext,
        ...history.slice(-HISTORY_LIMIT),
      ]),
      stopWhen: isStepCount(isMarketplace ? 6 : 4),
      tools: activeTools,
      providerOptions,
      onChunk: ({ chunk }) => {
        if (firstToken == null && chunk.type === "text-delta") firstToken = Date.now();
      },
    });
    const text = (await result.text).trim();
    const usage = await result.totalUsage;
    const steps = await result.steps;
    const toolParts: UIMessage["parts"] = [];
    for (const step of steps) {
      for (const tr of step.toolResults ?? []) {
        if (tr.toolName === "lookup_clinic" || tr.toolName === "request_appointment") {
          toolParts.push({
            type: `tool-${tr.toolName}`,
            toolCallId: tr.toolCallId,
            state: "output-available",
            input: tr.input,
            output: tr.output,
          } as unknown as UIMessage["parts"][number]);
        }
      }
    }
    await logFloTurn(db, {
      ...log,
      firstToken,
      input_tokens: usage.inputTokens,
      output_tokens: usage.outputTokens,
      steps: steps.length,
      ok: !!text,
      ...(text ? {} : { error: "Empty reply" }),
    });
    return { text, toolParts };
  } catch (e) {
    await logFloTurn(db, {
      ...log,
      firstToken,
      ok: false,
      error: String((e as Error)?.message ?? e),
    });
    throw e;
  }
}

/** Cache transcripts before reply generation so model/send retries never retranscribe a note. */
export async function prepareVoiceNote(
  db: Db,
  message: {
    id: string;
    body: string;
    media_id: string | null;
    transcription_state: string | null;
  },
): Promise<{ body: string; fallback?: string }> {
  if (message.transcription_state === "complete") return { body: message.body };
  const fallback = {
    body: "[Audio note could not be transcribed]",
    fallback:
      "Sorry, I couldn’t understand that voice note. Please send a new recording or type your question.",
  };
  if (["transcribing", "unknown", "failed"].includes(message.transcription_state ?? ""))
    return fallback;
  const save = async (state: string, error: string | null, body?: string) => {
    const { error: dbError } = await db
      .from("whatsapp_messages")
      .update({
        transcription_state: state,
        transcription_error: error,
        ...(body ? { body } : {}),
      })
      .eq("id", message.id);
    if (dbError) throw new Error(`Voice note save failed: ${dbError.message}`);
  };
  let file: File;
  try {
    if (!message.media_id) throw new UnsupportedVoiceNote("Audio media id is missing");
    file = await downloadWhatsAppAudio(message.media_id);
  } catch (error) {
    await save(
      error instanceof UnsupportedVoiceNote ? "failed" : "pending",
      String((error as Error).message).slice(0, 1000),
    );
    if (error instanceof UnsupportedVoiceNote) return fallback;
    throw error; // Read-only media failures remain recoverable through the durable reply queue.
  }
  await save("transcribing", null);
  let body: string;
  try {
    body = await transcribeWhatsAppAudio(file);
  } catch (error) {
    // A paid request may have executed: retain its state instead of replaying it automatically.
    await save(
      error instanceof UnsupportedVoiceNote ? "failed" : "unknown",
      String((error as Error).message).slice(0, 1000),
    );
    return fallback;
  }
  await save("complete", null, body);
  return { body };
}

async function replyTo(db: Db, msgId: string) {
  const { data: claimed, error: claimErr } = await db
    .from("whatsapp_messages")
    .update({ reply_state: "sending", reply_claimed_at: new Date().toISOString() })
    .eq("id", msgId)
    .in("reply_state", ["pending", "failed"])
    .lt("reply_attempts", MAX_REPLY_ATTEMPTS)
    .select("id,phone,body,wa_message_id,reply_attempts,message_type,media_id,transcription_state")
    .maybeSingle();
  if (claimErr) throw new Error(`claim failed: ${claimErr.message}`);
  if (!claimed) return;
  const fail = async (state: "failed" | "unknown", err: string) => {
    await db
      .from("whatsapp_messages")
      .update({
        reply_state: state,
        reply_error: err.slice(0, 1000),
        reply_attempts: claimed.reply_attempts + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", claimed.id);
  };
  try {
    if (!claimed.wa_message_id) throw new Error("Incoming WhatsApp message id is missing");
    const voice =
      claimed.message_type === "audio"
        ? await withWhatsAppTyping(claimed.wa_message_id, () => prepareVoiceNote(db, claimed))
        : { body: claimed.body };
    const routed = voice.fallback
      ? { text: voice.fallback }
      : await routeMessage(db, claimed.phone, voice.body);
    const visitorId = `whatsapp_${claimed.phone}`;
    const { data: convo, error: cErr } = await db
      .from("assistant_conversations")
      .upsert(
        { visitor_id: visitorId, updated_at: new Date().toISOString() },
        { onConflict: "visitor_id" },
      )
      .select("id,messages")
      .single();
    if (cErr || !convo) throw new Error(`conversation failed: ${cErr?.message}`);
    const prior = publicTrialHistory(
      (Array.isArray(convo.messages) ? convo.messages : []) as unknown as UIMessage[],
    );
    const userId = `wa-${claimed.wa_message_id}`;
    const history = prior.some((m) => m.id === userId)
      ? prior
      : [
          ...prior,
          {
            id: userId,
            role: "user" as const,
            parts: [{ type: "text" as const, text: voice.body }],
          },
        ];
    // Keep typing through model/tool work and sending, including first attempts and recovery.
    const sent = await withWhatsAppTyping(claimed.wa_message_id, async () => {
      const generated = routed.text
        ? { text: routed.text, toolParts: [] as UIMessage["parts"] }
        : await generateReply(db, convo.id, history, claimed.phone);
      if (!generated.text) return { ok: false as const, error: "Empty reply" };
      return {
        ...(await sendWhatsAppText(claimed.phone, generated.text)),
        text: generated.text,
        toolParts: generated.toolParts,
      };
    });
    if (!sent.ok) {
      return await fail("failed", sent.error);
    }
    const text = sent.text;
    const { data: out, error: outErr } = await db
      .from("whatsapp_messages")
      .insert({
        wa_message_id: sent.id,
        direction: "out",
        phone: claimed.phone,
        body: text,
        status: "accepted",
        conversation_id: convo.id,
        in_reply_to: claimed.id,
      })
      .select("id")
      .single();
    // An accepted send with failed storage is ambiguous: never blindly resend it.
    if (outErr || !out)
      return await fail(
        "unknown",
        `Accepted WhatsApp message ${sent.id}; outbound storage failed: ${outErr?.message ?? "missing record"}`,
      );
    const { error: stateErr } = await db
      .from("whatsapp_messages")
      .update({
        reply_state: "sent",
        reply_error: null,
        conversation_id: convo.id,
        reply_attempts: claimed.reply_attempts + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", claimed.id);
    if (stateErr) throw new Error(`reply completion failed: ${stateErr.message}`);
    const all = [
      ...history,
      {
        id: `wa-out-${out?.id ?? sent.id}`,
        role: "assistant",
        parts: [...sent.toolParts, { type: "text", text }],
      },
    ];
    const { error: historyErr } = await db
      .from("assistant_conversations")
      .update({ messages: all as never, updated_at: new Date().toISOString() })
      .eq("id", convo.id);
    if (historyErr) throw new Error(`reply history failed: ${historyErr.message}`);
    // Status callbacks that arrived before this id was saved become runnable now.
    const { error: reconcileErr } = await db
      .from("whatsapp_webhook_events")
      .update({ next_attempt_at: new Date().toISOString() })
      .is("processed_at", null)
      .eq("event", "whatsapp.status");
    if (reconcileErr)
      throw new Error(`status reconciliation scheduling failed: ${reconcileErr.message}`);
  } catch (e) {
    console.error("whatsapp reply failed", e);
    // If a durable outbound row exists, retrying would send a duplicate.
    const { data: existing, error: existingErr } = await db
      .from("whatsapp_messages")
      .select("id")
      .eq("in_reply_to", claimed.id)
      .limit(1);
    await fail(
      existingErr || existing?.length ? "unknown" : "failed",
      String((e as Error).message ?? e),
    );
  }
}

/** Bounded recovery pass: pending inbox events, then pending replies. Safe to run concurrently. */
export async function drainWhatsApp(db?: Db) {
  db ??= (await import("@/integrations/supabase/client.server")).supabaseAdmin;
  const now = new Date().toISOString();
  const { data: events, error: eventsError } = await db
    .from("whatsapp_webhook_events")
    .select("id,event,payload,attempts")
    .is("processed_at", null)
    .lte("next_attempt_at", now)
    .order("next_attempt_at")
    .limit(10);
  for (const ev of events ?? []) await processEvent(db, ev);
  if (eventsError) throw new Error(`Inbox recovery failed: ${eventsError.message}`);

  // Release replies stuck in "sending" (the worker was cut off). Retry when no reply was recorded;
  // only an unrecorded send whose outcome can't be known would risk a duplicate, which is rare.
  const { data: stuck } = await db
    .from("whatsapp_messages")
    .select("id")
    .eq("direction", "in")
    .eq("reply_state", "sending")
    .lt("reply_claimed_at", new Date(Date.now() - STUCK_SENDING_MS).toISOString());
  for (const m of stuck ?? []) {
    const { data: out } = await db
      .from("whatsapp_messages")
      .select("id")
      .eq("in_reply_to", m.id)
      .limit(1);
    await db
      .from("whatsapp_messages")
      .update(
        out?.length
          ? { reply_state: "sent", reply_error: null }
          : { reply_state: "pending", reply_error: "Released after an interrupted reply" },
      )
      .eq("id", m.id)
      .eq("reply_state", "sending");
  }

  // A reply to a message that sat unanswered too long would arrive out of context; mark it expired.
  await db
    .from("whatsapp_messages")
    .update({
      reply_state: "expired",
      reply_error: "Too old to answer",
      updated_at: new Date().toISOString(),
    })
    .eq("direction", "in")
    .in("reply_state", ["pending", "failed"])
    .lt("created_at", new Date(Date.now() - REPLY_EXPIRY_MS).toISOString());

  // Newest first, so a fresh message is never queued behind older retries.
  const { data: pending } = await db
    .from("whatsapp_messages")
    .select("id")
    .eq("direction", "in")
    .in("reply_state", ["pending", "failed"])
    .lt("reply_attempts", MAX_REPLY_ATTEMPTS)
    .order("created_at", { ascending: false })
    .limit(3);
  for (const m of pending ?? []) await replyTo(db, m.id);
}

/** Fire the typing indicator for every inbound message in a webhook payload. Never throws. */
export async function typingForPayload(payload: unknown) {
  const msgs = (value((payload ?? {}) as Json)["messages"] as Json[] | undefined) ?? [];
  await Promise.all(msgs.map((m) => (m["id"] ? sendTypingIndicator(String(m["id"])) : undefined)));
}
