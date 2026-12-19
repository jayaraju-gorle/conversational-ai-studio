import { webAssistantGreeting } from "@/lib/web-assistant";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { clinicVisitorKey } from "@/lib/clinic";
import { useStickToBottomContext } from "use-stick-to-bottom";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { MessageCircle, Phone, RotateCcw, Sparkles, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Tool, ToolContent, ToolHeader } from "@/components/ai-elements/tool";
import { ContactSummary } from "@/components/ContactSummary";
import { contactDetails, contactUpdateMessage } from "@/lib/assistant-contact";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { FloVoice } from "@/components/FloVoice";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";
import { trackDemoInteraction } from "@/lib/analytics";
import { startedOnEarlierDay } from "@/lib/web-conversations";

const KEY = "flo-visitor-id";
const MARKETPLACE_SUGGESTIONS = [
  "Which clinics can I book?",
  "Book an appointment",
  "How can Mirai help my business?",
];
const SCOPED_CLINIC_SUGGESTIONS = [
  "What are your opening hours?",
  "Doctors & consultation fees",
  "Book an appointment",
];
const ACTIVE_CLINIC_SUGGESTIONS = [
  "What are your opening hours?",
  "Book an appointment",
  "Show other onboarded clinics",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function visitorStorageKey(clinicId?: string) {
  return clinicId ? `${KEY}:${clinicId}` : KEY;
}

function createVisitorId(clinicUuid?: string) {
  const rand = crypto.randomUUID().replace(/-/g, "");
  return clinicUuid ? `web_c_${clinicVisitorKey(clinicUuid)}_${rand.slice(0, 16)}` : rand;
}

function visitorId(storageKey = KEY, clinicUuid?: string) {
  let id = localStorage.getItem(storageKey);
  if (
    !id ||
    !/^[A-Za-z0-9_-]{16,64}$/.test(id) ||
    (clinicUuid && !id.startsWith(`web_c_${clinicVisitorKey(clinicUuid)}_`))
  ) {
    id = createVisitorId(clinicUuid);
    localStorage.setItem(storageKey, id);
  }
  return id;
}

function useFloSession(enabled: boolean, clinicId?: string, clinicUuid?: string) {
  const storageKey = visitorStorageKey(clinicId);
  const [id, setId] = useState<string | null>(null);
  const [initial, setInitial] = useState<UIMessage[] | null>(null);
  const [demoBusiness, setDemoBusiness] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setId(null);
    setInitial(null);
    setDemoBusiness(null);
  }, [storageKey]);

  const restart = () => {
    const next = createVisitorId(clinicUuid);
    localStorage.setItem(storageKey, next);
    setId(next);
    setInitial([]);
  };

  useEffect(() => {
    if (!enabled || id) return;
    const v = visitorId(storageKey, clinicUuid);
    setId(v);
    const query = new URLSearchParams({ visitorId: v });
    if (clinicId) query.set("clinicId", clinicId);
    fetch(`/api/public/assistant?${query.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setDemoBusiness(typeof d.demoBusiness === "string" ? d.demoBusiness : null);
        const messages = Array.isArray(d.messages) ? d.messages : [];
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (
          messages.length &&
          typeof d.createdAt === "string" &&
          startedOnEarlierDay(d.createdAt, new Date(), zone)
        ) {
          const next = createVisitorId(clinicUuid);
          localStorage.setItem(storageKey, next);
          setId(next);
          setInitial([]);
          return;
        }
        setInitial(messages);
      })
      .catch(() => setInitial([]));
  }, [enabled, id, storageKey, clinicId, clinicUuid]);

  return { id, initial, demoBusiness, busy, setBusy, restart };
}

function RestartConversation({
  disabled,
  onRestart,
}: {
  disabled: boolean;
  onRestart: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Restart conversation"
          title="Restart conversation"
          disabled={disabled}
        >
          <RotateCcw />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Start a new conversation?</AlertDialogTitle>
          <AlertDialogDescription>
            This clears the chat from this window. Previously shared contact details remain saved
            with us.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep chatting</AlertDialogCancel>
          <AlertDialogAction onClick={onRestart}>Restart conversation</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EmbeddedClinicAssistant({
  className,
  clinicId,
}: {
  className?: string;
  clinicId?: string | undefined;
}) {
  const clinicUuid = clinicId && UUID_RE.test(clinicId) ? clinicId : undefined;
  const shortCode = clinicId && !UUID_RE.test(clinicId) ? clinicId.toUpperCase() : undefined;
  const { id, initial, demoBusiness, busy, setBusy, restart } = useFloSession(
    true,
    clinicId,
    clinicUuid,
  );
  return (
    <section
      className={cn("flex h-dvh min-h-0 flex-col bg-card text-card-foreground", className)}
      aria-label="Mirai conversation"
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Logo className="h-6 w-6 shrink-0" />
        <p className="min-w-0 flex-1 text-sm font-medium leading-snug">
          Mirai · 24/7 Assistant{demoBusiness ? ` (${demoBusiness})` : " · All Clinics"}
        </p>
        <RestartConversation disabled={busy || !initial} onRestart={restart} />
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {id && initial ? (
          <ChatBody
            key={`${clinicId ?? "default"}:${id}`}
            visitorId={id}
            clinicId={clinicId}
            shortCode={shortCode}
            initial={initial}
            demoBusiness={demoBusiness}
            onBusyChange={setBusy}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <Shimmer>Opening chat…</Shimmer>
          </div>
        )}
      </div>
    </section>
  );
}

export function SiteAssistant() {
  const [open, setOpen] = useState(false);
  const [prefillPrompt, setPrefillPrompt] = useState<string | undefined>(undefined);
  const { scopedClinicId, scopedClinicUuid, scopedShortCode, scopedPilotInactive, searchStr } =
    useRouterState({
      select: (state) => {
        const match = state.matches.find(
          (m) => m.routeId === "/c/$slug" || m.routeId === "/web-agent_/$id",
        );
        const params = match?.params as { id?: string; slug?: string } | undefined;
        const loader = match?.loaderData as
          | { id?: string; shortCode?: string; pilotStatus?: string }
          | null
          | undefined;
        const rawId = params?.id?.trim() || params?.slug?.trim() || undefined;
        const uuid =
          loader?.id && UUID_RE.test(loader.id)
            ? loader.id
            : rawId && UUID_RE.test(rawId)
              ? rawId
              : undefined;
        const shortCode =
          loader?.shortCode?.trim().toUpperCase() ||
          (rawId && !UUID_RE.test(rawId) ? rawId.toUpperCase() : undefined);
        const pilotInactive =
          loader?.pilotStatus === "pending_approval" || loader?.pilotStatus === "rejected";
        return {
          scopedClinicId: rawId,
          scopedClinicUuid: uuid,
          scopedShortCode: shortCode,
          scopedPilotInactive: pilotInactive,
          searchStr: state.location.searchStr ?? "",
        };
      },
    });

  useEffect(() => {
    const params = new URLSearchParams(searchStr);
    const prompt = params.get("prompt")?.trim();
    if (prompt) {
      setPrefillPrompt(prompt.slice(0, 2000));
      setOpen(true);
    }
  }, [searchStr]);

  const { id, initial, demoBusiness, busy, setBusy, restart } = useFloSession(
    open && !scopedPilotInactive,
    scopedClinicId,
    scopedClinicUuid,
  );

  if (scopedPilotInactive) return null;

  return (
    <>
      {(open || initial) && (
        <div
          role="dialog"
          hidden={!open}
          aria-label="Mirai conversation"
          className="fixed inset-x-2 bottom-20 z-50 flex h-[min(640px,calc(100dvh-7rem))] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[400px] [&[hidden]]:hidden"
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Logo className="h-6 w-6" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Mirai · 24/7 assistant</div>
              <div className="text-xs text-muted-foreground">
                {demoBusiness ?? "All onboarded clinics · Phone · WhatsApp · Web"}
              </div>
            </div>
            <RestartConversation disabled={busy || !initial} onRestart={restart} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
            >
              <X />
            </Button>
          </div>
          {id && initial ? (
            <ChatBody
              key={`${scopedClinicId ?? "default"}:${id}`}
              visitorId={id}
              clinicId={scopedClinicId}
              shortCode={scopedShortCode}
              initial={initial}
              initialPrompt={prefillPrompt}
              demoBusiness={demoBusiness}
              onBusyChange={setBusy}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <Shimmer>Opening chat…</Shimmer>
            </div>
          )}
        </div>
      )}
      <Button
        data-site-assistant-toggle
        aria-label={open ? "Close chat" : "Chat with us"}
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 h-12 rounded-full px-4 shadow-lg"
      >
        {open ? <X /> : <MessageCircle />}
        <span className="hidden sm:inline">{open ? "Close" : "Ask Mirai"}</span>
      </Button>
    </>
  );
}

function ChatBody({
  visitorId,
  clinicId,
  shortCode,
  initial,
  initialPrompt,
  demoBusiness,
  onBusyChange,
}: {
  visitorId: string;
  clinicId?: string | undefined;
  shortCode?: string | undefined;
  initial: UIMessage[];
  initialPrompt?: string | undefined;
  demoBusiness: string | null;
  onBusyChange: (busy: boolean) => void;
}) {
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/public/assistant",
        body: { visitorId, ...(clinicId ? { clinicId } : {}) },
      }),
    [visitorId, clinicId],
  );
  const { messages, setMessages, sendMessage, status, stop } = useChat({
    id: `flo-${visitorId}`,
    messages: initial,
    transport,
    onError: (e) => {
      let msg = e.message;
      try {
        msg = JSON.parse(e.message).error ?? msg;
      } catch {
        /* plain text */
      }
      toast.error(msg || "The assistant couldn't reply. Please try again.");
    },
  });
  const [voiceActive, setVoiceActive] = useState(false);
  const [captions, setCaptions] = useState<UIMessage[]>([]);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const busy = voiceActive || status === "submitted" || status === "streaming";
  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    if (!busy) textarea.current?.focus();
  }, [busy]);
  const visibleMessages = useMemo(() => [...messages, ...captions], [messages, captions]);
  const [text, setText] = useState(initialPrompt ?? "");
  useEffect(() => {
    if (initialPrompt) setText((prev) => (prev ? prev : initialPrompt));
  }, [initialPrompt]);
  const latestContactCall = messages
    .flatMap((m) => m.parts)
    .filter(
      (p) =>
        p.type === "tool-save_lead" &&
        p.state === "output-available" &&
        (p.output as { saved?: boolean } | undefined)?.saved,
    )
    .at(-1);

  const send = (t: string) => {
    const v = t.trim();
    if (!v || busy) return;
    sendMessage({ text: v });
    setText("");
  };

  return (
    <>
      <FloVoice
        visitorId={visitorId}
        clinicId={clinicId}
        disabled={status === "submitted" || status === "streaming" || voiceActive}
        onActive={setVoiceActive}
        onMessages={setMessages}
        onCaptions={setCaptions}
      />
      <Conversation className="min-h-0 flex-1" aria-label="Conversation with Mirai">
        <TranscriptFollow messages={visibleMessages} voiceActive={voiceActive} />
        <ConversationContent className="gap-4 p-4">
          {visibleMessages.length === 0 && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">{webAssistantGreeting(demoBusiness)}</p>
              <div className="flex flex-wrap gap-2">
                {(clinicId
                  ? SCOPED_CLINIC_SUGGESTIONS
                  : demoBusiness
                    ? ACTIVE_CLINIC_SUGGESTIONS
                    : MARKETPLACE_SUGGESTIONS
                ).map((s) => (
                  <Button
                    key={s}
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => send(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {visibleMessages.map((m) => (
            <Message key={m.id} from={m.role}>
              <MessageContent
                className={
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-transparent p-0 text-foreground"
                }
              >
                {m.parts.map((p, i) => {
                  if (p.type === "text")
                    return m.role === "assistant" ? (
                      <MessageResponse key={i}>{p.text}</MessageResponse>
                    ) : (
                      <span key={i} className="whitespace-pre-wrap">
                        {p.text}
                      </span>
                    );
                  if (p.type === "tool-save_lead") {
                    const saved =
                      p.state === "output-available" &&
                      (p.output as { saved?: boolean } | undefined)?.saved;
                    const details = contactDetails(p.input);
                    return (
                      <Tool key={i} defaultOpen={false}>
                        <ToolHeader
                          type={p.type}
                          state={p.state}
                          title={saved ? "Your shared details" : "Sharing your details"}
                        />
                        <ToolContent>
                          {saved && details ? (
                            <ContactSummary
                              details={details}
                              editable={p === latestContactCall}
                              busy={busy}
                              onUpdate={(updated) => send(contactUpdateMessage(updated))}
                            />
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {p.state === "output-error" || p.state === "output-available"
                                ? "We couldn’t save your details. Please try again."
                                : "Saving your shared details…"}
                            </p>
                          )}
                        </ToolContent>
                      </Tool>
                    );
                  }
                  return null;
                })}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && <Shimmer className="text-sm">Thinking…</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton
          aria-label="Scroll to latest message"
          title="Scroll to latest message"
        />
      </Conversation>
      <div className="border-t border-border p-3">
        {!voiceActive && (
          <PromptInput onSubmit={(msg) => send(msg.text)}>
            <PromptInputTextarea
              ref={textarea}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                clinicId
                  ? demoBusiness
                    ? `Ask about ${demoBusiness}…`
                    : "Ask about this clinic…"
                  : demoBusiness
                    ? `Ask Mirai about ${demoBusiness} or another clinic…`
                    : "Ask about any clinic or book an appointment…"
              }
              maxLength={2000}
              disabled={voiceActive}
            />
            <PromptInputFooter className="justify-between">
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <UserCheck className="h-3 w-3" /> Your details are only shared if you ask.
              </span>
              <PromptInputSubmit
                status={status}
                onStop={stop}
                disabled={voiceActive || (!busy && !text.trim())}
              />
            </PromptInputFooter>
          </PromptInput>
        )}
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <Button asChild variant="link" size="sm" className="h-auto px-0 text-xs">
            <a
              href={
                shortCode
                  ? `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${shortCode}`)}`
                  : WHATSAPP_ASSISTANT_URL
              }
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackDemoInteraction({
                  channel: "whatsapp",
                  sourcePage:
                    typeof window !== "undefined" ? `${window.location.pathname}#bubble` : "/#bubble",
                })
              }
            >
              <MessageCircle className="h-3 w-3" />
              Chat on WhatsApp
            </a>
          </Button>
          <Button asChild variant="link" size="sm" className="h-auto px-0 text-xs">
            <a
              href={PHONE_ASSISTANT_URL}
              onClick={() =>
                trackDemoInteraction({
                  channel: "phone",
                  sourcePage:
                    typeof window !== "undefined" ? `${window.location.pathname}#bubble` : "/#bubble",
                })
              }
            >
              <Phone className="h-3 w-3" />
              Call {PHONE_ASSISTANT_DISPLAY}
            </a>
          </Button>
          <Button asChild variant="link" size="sm" className="h-auto px-0 text-xs">
            <Link to="/ai-assistants">
              <Sparkles className="h-3 w-3" />
              AI Assistants
            </Link>
          </Button>
        </div>
      </div>
    </>
  );
}

function TranscriptFollow({
  messages,
  voiceActive,
}: {
  messages: UIMessage[];
  voiceActive: boolean;
}) {
  const { scrollToBottom } = useStickToBottomContext();
  const previousTurn = useRef<string | undefined>(undefined);
  useEffect(() => {
    const latest = messages.at(-1);
    const newVoiceTurn = voiceActive && latest?.id !== previousTurn.current;
    previousTurn.current = latest?.id;
    void scrollToBottom({ animation: "instant", preserveScrollPosition: !newVoiceTurn });
  }, [messages, voiceActive, scrollToBottom]);
  return null;
}
