import { useMemo, useState } from "react";
import { Building2, CheckCircle2, ClipboardList, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  LEAD_STAGE_MAP,
  normalizePhoneDigits,
  parseCallTrackerText,
  type ParsedTrackerEntry,
} from "@/lib/business-crm";
import { cn } from "@/lib/utils";

export type ExistingClinicMatch = {
  id: string;
  name: string;
  phone: string;
};

export function ProspectTrackerImportDialog({
  existingClinics,
  existingProspectPhones,
  importing,
  onImport,
}: {
  existingClinics: ExistingClinicMatch[];
  existingProspectPhones: Set<string>;
  importing: boolean;
  onImport: (
    entries: Array<{ entry: ParsedTrackerEntry; matchedClinicId: string | null }>,
  ) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [deselected, setDeselected] = useState<Set<number>>(new Set());

  const parsedEntries = useMemo(() => {
    const trimmed = rawText.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const json = JSON.parse(trimmed) as unknown;
        if (Array.isArray(json)) {
          return json
            .filter(
              (item): item is ParsedTrackerEntry =>
                Boolean(item) &&
                typeof item === "object" &&
                typeof (item as Record<string, unknown>)["business_name"] === "string",
            )
            .map((item) => ({
              business_name: item.business_name,
              ...(item.contact_name ? { contact_name: item.contact_name } : {}),
              phone: item.phone ?? "",
              stage: item.stage ?? "contacted",
              noteText: item.noteText ?? "",
              last_contacted_at: item.last_contacted_at ?? null,
              next_follow_up: item.next_follow_up ?? null,
              isDoNotCall: Boolean(item.isDoNotCall),
            }));
        }
      } catch {
        // Fall through to table parser
      }
    }
    return parseCallTrackerText(trimmed);
  }, [rawText]);

  const clinicByPhone = useMemo(() => {
    const map = new Map<string, ExistingClinicMatch>();
    for (const c of existingClinics) {
      const digits = normalizePhoneDigits(c.phone);
      if (digits) map.set(digits, c);
    }
    return map;
  }, [existingClinics]);

  const resolvedRows = useMemo(() => {
    return parsedEntries.map((entry, idx) => {
      const digits = normalizePhoneDigits(entry.phone);
      const matchedClinic =
        (digits ? clinicByPhone.get(digits) : undefined) ??
        existingClinics.find(
          (c) => c.name.trim().toLowerCase() === entry.business_name.trim().toLowerCase(),
        );
      const alreadyProspect = Boolean(digits && existingProspectPhones.has(digits));
      return {
        idx,
        entry,
        matchedClinic: matchedClinic ?? null,
        alreadyProspect,
      };
    });
  }, [parsedEntries, clinicByPhone, existingClinics, existingProspectPhones]);

  const selectedRows = resolvedRows.filter((r) => !deselected.has(r.idx));

  const toggleRow = (idx: number) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawText(text);
      setDeselected(new Set());
    } catch {
      toast.error("Couldn't read that file.");
    }
  };

  const handleImport = async () => {
    if (!selectedRows.length) return;
    await onImport(
      selectedRows.map((r) => ({
        entry: r.entry,
        matchedClinicId: r.matchedClinic?.id ?? null,
      })),
    );
    setRawText("");
    setDeselected(new Set());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ClipboardList className="h-4 w-4" />
          Import tracker
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import call tracker</DialogTitle>
          <DialogDescription>
            Paste a pipe-separated (<code className="font-mono text-xs">|</code>) or tab-separated
            call tracker table — or upload a tracker JSON file. Existing clinics are matched by
            phone number automatically; new ones are added to Prospective Leads.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted">
              <Upload className="h-3.5 w-3.5 text-primary" />
              Upload tracker JSON / TXT
              <input
                type="file"
                accept=".json,.txt,.md,.csv,application/json,text/plain"
                className="sr-only"
                onChange={(e) => void handleFileChange(e)}
              />
            </label>
            {rawText && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setRawText("");
                  setDeselected(new Set());
                }}
              >
                Clear
              </Button>
            )}
          </div>

          <Textarea
            rows={5}
            placeholder={
              "Date | Clinic / Contact | Phone Number | Call Time | Outcome / Notes | Next Step\n19 Nov | Hanvi Dental Clinic - Dr. Sandeep | +91 99596 39696 | 2m 8s | Interested, demo done. | Contact on phone again"
            }
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setDeselected(new Set());
            }}
            className="font-mono text-xs"
          />

          {resolvedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Parsed <strong className="text-foreground">{resolvedRows.length}</strong> entries
                  ({selectedRows.length} selected)
                </span>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {resolvedRows.map(({ idx, entry, matchedClinic, alreadyProspect }) => {
                  const checked = !deselected.has(idx);
                  const stageMeta = LEAD_STAGE_MAP[entry.stage];
                  return (
                    <label
                      key={`${entry.business_name}-${idx}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs transition-colors",
                        checked
                          ? "border-border bg-card"
                          : "border-border/50 bg-muted/30 opacity-60",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(idx)}
                        className="mt-0.5 h-4 w-4 accent-primary"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {entry.business_name}
                          </span>
                          {entry.contact_name && (
                            <span className="text-muted-foreground">({entry.contact_name})</span>
                          )}
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              stageMeta.badgeClass,
                            )}
                          >
                            {stageMeta.label}
                          </span>
                        </div>

                        <p className="text-muted-foreground">
                          {entry.phone || "No phone"}
                          {entry.last_contacted_at
                            ? ` · Called ${new Date(entry.last_contacted_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
                            : ""}
                          {entry.next_follow_up ? ` · Follow-up ${entry.next_follow_up}` : ""}
                        </p>

                        <p className="line-clamp-2 text-muted-foreground">{entry.noteText}</p>

                        <div className="pt-0.5">
                          {matchedClinic ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              <Building2 className="h-3 w-3" />
                              Updates existing clinic: {matchedClinic.name}
                            </span>
                          ) : alreadyProspect ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-400">
                              <CheckCircle2 className="h-3 w-3" />
                              Updates existing prospective lead
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                              <UserPlus className="h-3 w-3" />
                              Adds new prospective lead
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={importing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={selectedRows.length === 0 || importing}
              loading={importing}
              loadingLabel="Importing…"
              onClick={() => void handleImport()}
            >
              Import {selectedRows.length || ""} {selectedRows.length === 1 ? "entry" : "entries"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
