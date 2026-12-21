import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
  Star,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ClinicCrmData } from "@/lib/business-crm";
import {
  onboardClinicFromPlaceFn,
  searchClinicPlacesFn,
} from "@/lib/clinic-claim.functions";
import type {
  OnboardFromPlaceResult,
  OnDemandPlaceCandidate,
} from "@/lib/server/clinic-discovery.server";

export interface OnDemandOnboardTarget {
  query: string;
  title?: string | undefined;
  overridePhone?: string | undefined;
  overrideEmail?: string | undefined;
  crm?: ClinicCrmData | undefined;
  manualProspectId?: string | undefined;
  inboundLeadId?: string | undefined;
}

export function OnDemandOnboardDialog({
  open,
  onOpenChange,
  target,
  onOnboarded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: OnDemandOnboardTarget | null;
  onOnboarded?:
    | ((result: OnboardFromPlaceResult, manualProspectId?: string, inboundLeadId?: string) => void)
    | undefined;
}) {
  const queryClient = useQueryClient();
  const searchPlaces = useServerFn(searchClinicPlacesFn);
  const onboardPlace = useServerFn(onboardClinicFromPlaceFn);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<OnDemandPlaceCandidate[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [onboardingId, setOnboardingId] = useState<string | null>(null);
  const [result, setResult] = useState<OnboardFromPlaceResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (trimmed.length < 2) {
        toast.error("Enter a clinic name (and area/city) to search.");
        return;
      }
      setSearching(true);
      setSearchError(null);
      setResult(null);
      try {
        const list = await searchPlaces({ data: { query: trimmed } });
        setCandidates(list);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Could not search Google Places.");
        setCandidates([]);
      } finally {
        setSearching(false);
      }
    },
    [searchPlaces],
  );

  useEffect(() => {
    if (!open) return;
    const initial = target?.query.trim() ?? "";
    setQuery(initial);
    setCandidates(null);
    setSearchError(null);
    setResult(null);
    setCopiedLink(false);
    if (initial.length >= 2) {
      void runSearch(initial);
    }
  }, [open, target, runSearch]);

  const handleOnboard = async (candidate: OnDemandPlaceCandidate) => {
    setOnboardingId(candidate.placeId);
    try {
      const res = await onboardPlace({
        data: {
          place: candidate.place,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
          overridePhone: target?.overridePhone || undefined,
          overrideEmail: target?.overrideEmail || undefined,
          crm: target?.crm
            ? {
                stage: target.crm.stage,
                notes: target.crm.notes,
                ...(target.crm.contact_name ? { contact_name: target.crm.contact_name } : {}),
                ...(target.crm.last_contacted_at
                  ? { last_contacted_at: target.crm.last_contacted_at }
                  : {}),
                ...(target.crm.next_follow_up
                  ? { next_follow_up: target.crm.next_follow_up }
                  : {}),
              }
            : undefined,
        },
      });
      setResult(res);
      await queryClient.invalidateQueries({ queryKey: ["clinics"] });
      onOnboarded?.(res, target?.manualProspectId, target?.inboundLeadId);
      toast.success(
        res.alreadyExisted
          ? `${res.name} is already onboarded — ready to share!`
          : `Onboarded ${res.name} — personalized link is live!`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't onboard this clinic.");
    } finally {
      setOnboardingId(null);
    }
  };

  const copyBookingLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Personalized clinic link copied");
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-primary" />
            {target?.title ? `Auto-Onboard: ${target.title}` : "Quick Auto-Onboard Clinic"}
          </DialogTitle>
          <DialogDescription>
            Look up any clinic on Google Maps, pull its public hours, phone, address, and website
            doctors, and publish a live personalized assistant link in one click — no preset or
            deployment needed.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {result.name}{" "}
                  {result.shortCode && (
                    <span className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">
                      TRY {result.shortCode}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {result.alreadyExisted
                    ? "Already onboarded — your personalized assistant page is ready to share."
                    : `Live now with ${result.doctorsCount} doctor${result.doctorsCount === 1 ? "" : "s"} detected from public info.`}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs break-all text-foreground">
              {result.bookingUrl}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copyBookingLink(result.bookingUrl)}
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? "Copied Link" : "Copy Personalized Link"}
              </Button>
              {result.whatsappOutreachUrl && (
                <Button asChild size="sm">
                  <a
                    href={result.whatsappOutreachUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Send Demo on WhatsApp
                  </a>
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <a href={result.bookingUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Clinic Page
                </a>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link
                  to="/clinics/$id/edit"
                  params={{ id: result.id }}
                  onClick={() => onOpenChange(false)}
                >
                  Edit Details
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. AJ's Woman & Child Clinic Kondapur Hyderabad"
                  className="pl-9"
                  aria-label="Search clinic on Google Maps"
                />
              </div>
              <Button type="submit" loading={searching} loadingLabel="Searching…">
                Search
              </Button>
            </form>

            {searchError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                {searchError}
              </div>
            )}

            {candidates !== null && !searching && (
              <div className="space-y-2">
                {candidates.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No Google Maps listings matched &ldquo;{query}&rdquo;. Try adding the locality
                    or city name.
                  </p>
                ) : (
                  candidates.map((cand) => {
                    const isOnboarding = onboardingId === cand.placeId;
                    return (
                      <div
                        key={cand.placeId}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-foreground">
                              {cand.name}
                            </span>
                            {cand.primaryTypeDisplayName && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {cand.primaryTypeDisplayName}
                              </span>
                            )}
                            {cand.alreadyOnboarded && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                Already onboarded
                              </span>
                            )}
                          </div>
                          {cand.rating != null && (
                            <p className="flex items-center gap-1 text-muted-foreground">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <strong className="text-foreground">{cand.rating.toFixed(1)}</strong>
                              {cand.reviews != null && <span>({cand.reviews} reviews)</span>}
                            </p>
                          )}
                          {cand.address && (
                            <p className="flex items-start gap-1 text-muted-foreground">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                              <span className="line-clamp-2">{cand.address}</span>
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                            {cand.phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {cand.phone}
                              </span>
                            )}
                            {cand.websiteUri && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <Globe className="h-3 w-3" />
                                {cand.websiteUri.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 36)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {cand.alreadyOnboarded && cand.existingSlug ? (
                            <Button asChild size="sm" variant="outline">
                              <a
                                href={`/c/${encodeURIComponent(cand.existingSlug)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open Page
                              </a>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              loading={isOnboarding}
                              loadingLabel="Onboarding…"
                              disabled={Boolean(onboardingId)}
                              onClick={() => void handleOnboard(cand)}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Onboard Now
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
