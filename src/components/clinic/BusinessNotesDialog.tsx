import { useEffect, useState } from "react";
import { Calendar, MessageCircle, Mic, Phone, Plus, StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoiceNoteInput } from "@/components/clinic/VoiceNoteInput";
import {
  buildCallHref,
  buildWhatsAppReachUrl,
  LEAD_STAGES,
  type ClinicCrmData,
  type CrmNote,
  type LeadStage,
} from "@/lib/business-crm";
import { cn } from "@/lib/utils";

export type NotesDialogAccount = {
  id: string;
  businessName: string;
  shortCode?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  subtitle?: string | undefined;
  crm: ClinicCrmData;
};

export function BusinessNotesDialog({
  account,
  open,
  onOpenChange,
  saving,
  onSave,
  onLogOutreach,
}: {
  account: NotesDialogAccount | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saving: boolean;
  onSave: (nextCrm: ClinicCrmData) => Promise<void> | void;
  onLogOutreach?: () => void;
}) {
  const [stage, setStage] = useState<LeadStage>("new");
  const [contactName, setContactName] = useState("");
  const [nextFollowUp, setNextFollowUp] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);

  useEffect(() => {
    if (!account) return;
    setStage(account.crm.stage);
    setContactName(account.crm.contact_name ?? "");
    setNextFollowUp(account.crm.next_follow_up ?? "");
    setNoteDraft("");
    setUsedVoice(false);
  }, [account]);

  if (!account) return null;

  const waUrl = buildWhatsAppReachUrl(account.phone, account.businessName, {
    shortCode: account.shortCode,
  });
  const telUrl = buildCallHref(account.phone);

  const handleSaveMeta = async () => {
    const trimmedDraft = noteDraft.trim();
    const nextNotes: CrmNote[] = trimmedDraft
      ? [
          {
            id: crypto.randomUUID(),
            text: trimmedDraft,
            source: usedVoice ? "voice" : "typed",
            created_at: new Date().toISOString(),
          },
          ...account.crm.notes,
        ]
      : account.crm.notes;

    await onSave({
      ...account.crm,
      stage,
      notes: nextNotes,
      ...(contactName.trim() ? { contact_name: contactName.trim() } : { contact_name: "" }),
      next_follow_up: nextFollowUp || null,
    });
    setNoteDraft("");
    setUsedVoice(false);
  };

  const handleDeleteNote = async (noteId: string) => {
    await onSave({
      ...account.crm,
      stage,
      notes: account.crm.notes.filter((n) => n.id !== noteId),
      ...(contactName.trim() ? { contact_name: contactName.trim() } : {}),
      next_follow_up: nextFollowUp || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-primary" />
            {account.businessName}
          </DialogTitle>
          <DialogDescription>
            {account.subtitle || "Track pipeline stage, follow-ups, and typed or voice notes."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Quick Reach CTAs */}
          <div className="flex flex-wrap items-center gap-2">
            {waUrl && (
              <Button asChild size="sm" variant="outline" onClick={onLogOutreach}>
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp
                </a>
              </Button>
            )}
            {telUrl && (
              <Button asChild size="sm" variant="outline" onClick={onLogOutreach}>
                <a href={telUrl}>
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Call {account.phone}
                </a>
              </Button>
            )}
            {account.crm.last_contacted_at && (
              <span className="text-xs text-muted-foreground">
                Last reached{" "}
                {new Date(account.crm.last_contacted_at).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            )}
          </div>

          {/* Pipeline Stage Selector */}
          <div className="space-y-2">
            <Label>Lead stage</Label>
            <div className="flex flex-wrap gap-1.5">
              {LEAD_STAGES.map((s) => {
                const active = stage === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                      active
                        ? `${s.badgeClass} ring-2 ring-primary/50`
                        : "border border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", s.dotClass)} />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contact & Follow-up */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="crm-contact-name">Contact person</Label>
              <Input
                id="crm-contact-name"
                placeholder="e.g. Dr. Ramesh / Front desk"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="crm-follow-up">Next follow-up</Label>
              <Input
                id="crm-follow-up"
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
              />
            </div>
          </div>

          {/* Add Note (Typed or Voice) */}
          <div className="space-y-2">
            <Label>Add note (type or dictate by voice)</Label>
            <VoiceNoteInput
              value={noteDraft}
              onChange={setNoteDraft}
              onVoiceUsed={() => setUsedVoice(true)}
              disabled={saving}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              loading={saving}
              loadingLabel="Saving…"
              onClick={() => void handleSaveMeta()}
            >
              <Plus className="h-3.5 w-3.5" />
              {noteDraft.trim() ? "Save note & updates" : "Save changes"}
            </Button>
          </div>

          {/* Notes Timeline */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Notes history ({account.crm.notes.length})
              </p>
            </div>
            {account.crm.notes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No notes yet. Type a note or tap Dictate note above to log a call summary.
              </p>
            ) : (
              <ul className="space-y-2">
                {account.crm.notes.map((note) => (
                  <li
                    key={note.id}
                    className="group rounded-lg border border-border bg-muted/30 p-3 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="whitespace-pre-wrap text-foreground">{note.text}</p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Delete note"
                        disabled={saving}
                        onClick={() => void handleDeleteNote(note.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(note.created_at).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      {note.source === "voice" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                          <Mic className="h-2.5 w-2.5" />
                          Voice note
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
