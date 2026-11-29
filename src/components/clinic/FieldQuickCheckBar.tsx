import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  MessageCircle,
  Mic,
  Phone,
  PhoneCall,
  Sparkles,
  StickyNote,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoiceNoteInput } from "@/components/clinic/VoiceNoteInput";
import {
  buildCallHref,
  buildWhatsAppReachUrl,
  findPhoneMatches,
  LEAD_STAGE_MAP,
  LEAD_STAGES,
  phoneComparisonKey,
  type LeadStage,
  type PhoneLookupMatch,
  type PhoneLookupRecord,
  type ProspectiveLead,
} from "@/lib/business-crm";
import { cn } from "@/lib/utils";

const QUICK_STAGES: LeadStage[] = ["contacted", "new", "demo_sent", "paused"];

export function FieldQuickCheckBar({
  records,
  saving,
  onAddProspect,
  onOpenNotes,
  onLogOutreach,
}: {
  records: PhoneLookupRecord[];
  saving: boolean;
  onAddProspect: (prospect: ProspectiveLead) => Promise<void>;
  onOpenNotes: (match: PhoneLookupMatch) => void;
  onLogOutreach: (match: PhoneLookupMatch) => void;
}) {
  const [phoneInput, setPhoneInput] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [stage, setStage] = useState<LeadStage>("contacted");
  const [noteText, setNoteText] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);

  const normalizedKey = phoneComparisonKey(phoneInput);
  const hasValidPhone = normalizedKey.length >= 7;

  const matches = useMemo(
    () => (hasValidPhone ? findPhoneMatches(phoneInput, records) : []),
    [hasValidPhone, phoneInput, records],
  );

  const telHref = buildCallHref(phoneInput);
  const waHref = buildWhatsAppReachUrl(phoneInput, businessName.trim() || "Clinic");

  const clearAll = () => {
    setPhoneInput("");
    setBusinessName("");
    setContactName("");
    setStage("contacted");
    setNoteText("");
    setUsedVoice(false);
  };

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      toast.error("Enter the clinic or business name.");
      return;
    }
    const now = new Date().toISOString();
    const prospect: ProspectiveLead = {
      id: crypto.randomUUID(),
      business_name: businessName.trim(),
      ...(contactName.trim() ? { contact_name: contactName.trim() } : {}),
      phone: phoneInput.trim(),
      source: "manual",
      stage,
      notes: noteText.trim()
        ? [
            {
              id: crypto.randomUUID(),
              text: noteText.trim(),
              source: usedVoice ? "voice" : "typed",
              created_at: now,
            },
          ]
        : [],
      last_contacted_at: stage === "new" ? null : now,
      next_follow_up: null,
      created_at: now,
      updated_at: now,
    };

    await onAddProspect(prospect);
    clearAll();
  };

  return (
    <section
      aria-labelledby="field-quick-check-heading"
      className="rounded-xl border border-primary/30 bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="field-quick-check-heading"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <PhoneCall className="h-4 w-4 text-primary" />
            Quick Field Check &amp; Add Prospect
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Enter a phone number before calling to instantly check past history — or log a new
            contact on the spot.
          </p>
        </div>
        {phoneInput && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={clearAll}
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </Button>
        )}
      </div>

      {/* Phone input bar */}
      <div className="relative mt-3">
        <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="tel"
          inputMode="tel"
          aria-label="Check phone number in CRM"
          placeholder="Type or paste phone number (e.g. 99596 39696)…"
          className="h-11 pl-9 pr-9 text-base sm:h-10 sm:text-sm"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
        />
        {phoneInput && (
          <button
            type="button"
            aria-label="Clear phone number"
            onClick={clearAll}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Match Results: Already Existing / Contacted */}
      {hasValidPhone && matches.length > 0 && (
        <div className="mt-3 space-y-3">
          {matches.map((match) => {
            const stageMeta = LEAD_STAGE_MAP[match.stage];
            const matchWaUrl = buildWhatsAppReachUrl(match.phone, match.businessName, {
              shortCode: match.shortCode,
            });
            const matchTelUrl = buildCallHref(match.phone);

            return (
              <div
                key={`${match.kind}-${match.id}`}
                className={cn(
                  "rounded-xl border p-3.5 space-y-3",
                  match.isDoNotCall
                    ? "border-destructive/50 bg-destructive/5"
                    : match.wasContacted
                      ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30"
                      : "border-sky-300 bg-sky-50/50 dark:border-sky-800 dark:bg-sky-950/30",
                )}
              >
                {/* Status flag banner */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    {match.isDoNotCall ? (
                      <span className="inline-flex items-center gap-1.5 text-destructive">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        Already in CRM — Paused / Do Not Call
                      </span>
                    ) : match.wasContacted ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        Already contacted
                        {match.lastContactedAt
                          ? ` on ${new Date(match.lastContactedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
                          : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sky-800 dark:text-sky-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        Already in CRM (Not contacted yet)
                      </span>
                    )}
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      stageMeta.badgeClass,
                    )}
                  >
                    {stageMeta.label}
                  </span>
                </div>

                {/* Matched Business Info */}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="break-words text-sm font-semibold text-foreground">
                      {match.businessName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-inset ring-border">
                      {match.kind === "clinic" ? (
                        <>
                          <Building2 className="h-2.5 w-2.5" /> With business info
                        </>
                      ) : match.kind === "inbound_lead" ? (
                        "Inbound lead"
                      ) : (
                        "Prospective lead"
                      )}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[match.contactName, match.phone].filter(Boolean).join(" · ")}
                    {match.nextFollowUp ? ` · Follow-up ${match.nextFollowUp}` : ""}
                  </p>
                </div>

                {/* Previous History Notes */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Previous history ({match.notes.length})
                  </p>
                  {match.notes.length === 0 ? (
                    <p className="text-xs italic text-muted-foreground">
                      No notes logged yet for this contact.
                    </p>
                  ) : (
                    <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                      {match.notes.slice(0, 5).map((note) => (
                        <li
                          key={note.id}
                          className="rounded-lg border border-border/80 bg-background/90 px-3 py-2 text-xs"
                        >
                          <p className="whitespace-pre-wrap text-foreground">{note.text}</p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-2.5 w-2.5" />
                              {new Date(note.created_at).toLocaleDateString(undefined, {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                            {note.source === "voice" ? (
                              <span className="inline-flex items-center gap-0.5 text-primary">
                                <Mic className="h-2.5 w-2.5" /> Voice
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5">
                                <StickyNote className="h-2.5 w-2.5" /> Note
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  {matchTelUrl && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                    >
                      <a href={matchTelUrl} onClick={() => onLogOutreach(match)}>
                        <Phone className="h-3.5 w-3.5 text-primary" />
                        Call
                      </a>
                    </Button>
                  )}
                  {matchWaUrl && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                    >
                      <a
                        href={matchWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onLogOutreach(match)}
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                        WhatsApp
                      </a>
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                    onClick={() => onOpenNotes(match)}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Add / dictate note
                  </Button>
                  {match.kind === "clinic" && (
                    <Button
                      asChild
                      size="sm"
                      variant="secondary"
                      className="h-9 w-full text-xs sm:h-8 sm:w-auto"
                    >
                      <Link to="/clinics/$id" params={{ id: match.id }}>
                        Manage <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Contact: Not Found in CRM -> Fast Field Quick-Add */}
      {hasValidPhone && matches.length === 0 && (
        <form
          onSubmit={(e) => void handleQuickSave(e)}
          className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              New contact — not contacted before
            </span>
            <div className="flex items-center gap-1.5">
              {telHref && (
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <a href={telHref}>
                    <Phone className="h-3.5 w-3.5 text-primary" />
                    Call now
                  </a>
                </Button>
              )}
              {waHref && (
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="field-business-name" className="text-xs">
                Clinic / Business name *
              </Label>
              <Input
                id="field-business-name"
                required
                placeholder="e.g. Smile Care Dental"
                className="h-10 bg-background sm:h-9"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="field-contact-name" className="text-xs">
                Contact person (optional)
              </Label>
              <Input
                id="field-contact-name"
                placeholder="e.g. Dr. Kiran / Reception"
                className="h-10 bg-background sm:h-9"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Stage</Label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_STAGES.map((stageId) => {
                const meta = LEAD_STAGES.find((s) => s.id === stageId)!;
                const active = stage === stageId;
                return (
                  <button
                    key={stageId}
                    type="button"
                    onClick={() => setStage(stageId)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                      active
                        ? `${meta.badgeClass} ring-2 ring-primary/50`
                        : "border border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Call note (type or dictate right after hanging up)</Label>
            <VoiceNoteInput
              value={noteText}
              onChange={setNoteText}
              onVoiceUsed={() => setUsedVoice(true)}
              rows={2}
              disabled={saving}
              placeholder="e.g. Spoke to receptionist, doctor available after 5 PM…"
            />
          </div>

          <Button
            type="submit"
            className="h-10 w-full sm:h-9 sm:w-auto"
            loading={saving}
            loadingLabel="Saving…"
          >
            <UserPlus className="h-4 w-4" />
            Save prospect to CRM
          </Button>
        </form>
      )}
    </section>
  );
}
