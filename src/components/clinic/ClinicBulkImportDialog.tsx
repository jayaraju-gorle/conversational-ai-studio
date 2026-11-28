import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, MessageCircle, Upload } from "lucide-react";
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
import type { ClinicInput } from "@/lib/clinic";
import { saveClinic } from "@/lib/clinic-store";

export interface DiscoveredClinicImportItem {
  shortCode: string;
  clinic: ClinicInput;
  rating?: number | null;
  reviews?: number | null;
  radiusKm?: number | null;
  bookingUrl?: string;
  outreachUrl?: string;
}

export function ClinicBulkImportDialog({
  userId,
  existingNames,
  existingCodes,
}: {
  userId: string;
  existingNames: Set<string>;
  existingCodes: Set<string>;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<DiscoveredClinicImportItem[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [importedIndices, setImportedIndices] = useState<Set<number>>(new Set());

  const isDuplicate = (item: DiscoveredClinicImportItem) =>
    existingNames.has(item.clinic.name.trim().toLowerCase()) ||
    existingCodes.has(item.shortCode.trim().toUpperCase());

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        toast.error("Expected a JSON array from data/discovered-clinics.json");
        return;
      }
      const valid = parsed.filter(
        (x): x is DiscoveredClinicImportItem =>
          Boolean(x && typeof x === "object" && (x as DiscoveredClinicImportItem).clinic?.name),
      );
      if (!valid.length) {
        toast.error("No valid clinic entries found in that file.");
        return;
      }
      setItems(valid);
      setImportedIndices(new Set());
      const nextSelected = new Set<number>();
      valid.forEach((item, idx) => {
        if (!isDuplicate(item)) nextSelected.add(idx);
      });
      setSelected(nextSelected);
    } catch {
      toast.error("Could not parse JSON file.");
    }
  };

  const toggleIndex = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleImport = async () => {
    const indices = [...selected].filter((i) => !importedIndices.has(i));
    if (!indices.length) return;
    setImporting(true);
    let okCount = 0;
    let failCount = 0;
    const newlyImported = new Set(importedIndices);

    for (const idx of indices) {
      const item = items[idx];
      if (!item) continue;
      try {
        await saveClinic(userId, item.clinic, undefined, {
          shortCode: item.shortCode,
          updatedBy: "Clinic Discovery Import",
        });
        newlyImported.add(idx);
        okCount++;
      } catch (err) {
        console.error("Failed to import clinic", item.clinic.name, err);
        failCount++;
      }
    }

    setImportedIndices(newlyImported);
    setImporting(false);
    await queryClient.invalidateQueries({ queryKey: ["clinics"] });
    if (okCount > 0) {
      toast.success(
        `Imported ${okCount} clinic${okCount === 1 ? "" : "s"}${failCount ? ` (${failCount} failed)` : ""}.`,
      );
    } else if (failCount > 0) {
      toast.error(`Failed to import ${failCount} clinic${failCount === 1 ? "" : "s"}.`);
    }
  };

  const pendingCount = [...selected].filter((i) => !importedIndices.has(i)).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="h-4 w-4" /> Import JSON
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import discovered clinics</DialogTitle>
          <DialogDescription>
            Select <code className="font-mono text-xs">data/discovered-clinics.json</code> generated
            by <code className="font-mono text-xs">scripts/discover-clinics.ts</code> to create live
            booking pages and staff portals in one click.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground">
            <Upload className="h-4 w-4 text-primary" />
            <span>Choose discovered-clinics.json</span>
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void handleFileChange(e)}
            />
          </label>

          {items.length > 0 && (
            <>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {items.map((item, idx) => {
                  const dup = isDuplicate(item);
                  const done = importedIndices.has(idx);
                  return (
                    <div
                      key={`${item.shortCode}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-sm"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={selected.has(idx)}
                          disabled={importing || done}
                          onChange={() => toggleIndex(idx)}
                          className="mt-1 h-4 w-4 accent-primary"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{item.clinic.name}</span>
                            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                              {item.shortCode}
                            </span>
                            {done && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                                <CheckCircle2 className="h-3 w-3" /> Imported
                              </span>
                            )}
                            {!done && dup && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-600">
                                Already exists
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {item.clinic.phone || "No phone"}
                            {item.rating ? ` · ${item.rating}★ (${item.reviews ?? 0})` : ""}
                            {item.clinic.address ? ` · ${item.clinic.address}` : ""}
                          </p>
                        </div>
                      </label>
                      {done && item.outreachUrl && (
                        <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                          <a href={item.outreachUrl} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-3.5 w-3.5 text-primary" />
                            Send WA
                            <ExternalLink className="h-3 w-3 opacity-70" />
                          </a>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">
                  {pendingCount} selected to import · {importedIndices.size} imported
                </p>
                <Button
                  disabled={pendingCount === 0 || importing}
                  loading={importing}
                  loadingLabel="Importing clinics…"
                  onClick={() => void handleImport()}
                >
                  Import {pendingCount} clinic{pendingCount === 1 ? "" : "s"}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
