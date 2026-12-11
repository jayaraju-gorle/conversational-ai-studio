import { useId, useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EMR_OPTIONS, submitPilotRequestForm } from "@/lib/lead-form.functions";
import {
  formatUtmSummary,
  getStoredUtmParams,
  trackLeadConversion,
} from "@/lib/analytics";

export type EmrOption = (typeof EMR_OPTIONS)[number];

export function ContactRequestForm({
  defaultSoftware = "Eka Care",
  sourcePage = "/integrations",
  heading = "Start your free 2-week clinic pilot",
  subtitle = "Share your clinic details below. We configure Mirai with your timings, doctors, and fees alongside your existing clinic software — usually within 24 to 48 hours.",
  roiSummary,
  roiBannerText,
  estimatedValueInr,
  submitLabel = "Request Free 2-Week Pilot & Setup Guide",
}: {
  defaultSoftware?: EmrOption;
  sourcePage?: string;
  heading?: string;
  subtitle?: string;
  roiSummary?: string;
  roiBannerText?: string;
  estimatedValueInr?: number;
  submitLabel?: string;
}) {
  const uid = useId();
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "");
    setStatus("sending");
    setError(null);
    try {
      const currentSoftware = get("currentSoftware") as EmrOption;
      const cityArea = get("cityArea");
      const utmSummary = formatUtmSummary(getStoredUtmParams()) ?? "";
      await submitPilotRequestForm({
        data: {
          fullName: get("fullName"),
          clinicName: get("clinicName"),
          cityArea,
          mobileNumber: get("mobileNumber"),
          currentSoftware,
          pilotStartDate: get("pilotStartDate"),
          sourcePage,
          roiSummary: roiSummary ?? "",
          utmSummary,
          website: get("website"),
        },
      });
      trackLeadConversion({
        sourcePage,
        currentSoftware,
        cityArea,
        ...(estimatedValueInr !== undefined ? { estimatedValueInr } : {}),
      });
      setStatus("done");
    } catch {
      setError(
        "Please verify all required fields (including a valid mobile number) and try again.",
      );
      setStatus("idle");
    }
  }

  return (
    <section
      id="pilot-request"
      aria-labelledby={`${uid}-heading`}
      className="scroll-mt-20 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
    >
      <div className="max-w-2xl space-y-2">
        <h2 id={`${uid}-heading`} className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {heading}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
      </div>

      {roiBannerText && status !== "done" && (
        <div
          data-testid="pilot-roi-banner"
          className="mt-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-foreground"
        >
          {roiBannerText}
        </div>
      )}

      {status === "done" ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            Pilot request received
          </p>
          <p className="mt-1.5 text-muted-foreground">
            Thank you. Our onboarding team will reach out on your mobile / WhatsApp number with your
            tailored setup guide and pilot schedule.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-name`}>Full Name *</Label>
            <Input
              id={`${uid}-name`}
              name="fullName"
              required
              maxLength={120}
              placeholder="e.g. Dr. Ananya Reddy"
              className="min-h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-clinic`}>Clinic / Hospital Name *</Label>
            <Input
              id={`${uid}-clinic`}
              name="clinicName"
              required
              maxLength={160}
              placeholder="e.g. Apex Multispecialty Clinic"
              className="min-h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-city`}>City / Area *</Label>
            <Input
              id={`${uid}-city`}
              name="cityArea"
              required
              maxLength={120}
              placeholder="e.g. Hyderabad, Kondapur"
              className="min-h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-mobile`}>Mobile Number / WhatsApp *</Label>
            <Input
              id={`${uid}-mobile`}
              name="mobileNumber"
              type="tel"
              inputMode="tel"
              required
              minLength={7}
              maxLength={40}
              placeholder="e.g. +91 98XXX XXXXX"
              className="min-h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-emr`}>Current Clinic Software / EMR *</Label>
            <select
              id={`${uid}-emr`}
              name="currentSoftware"
              defaultValue={defaultSoftware}
              required
              className="flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {EMR_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-date`}>Preferred Pilot Start Date</Label>
            <Input id={`${uid}-date`} name="pilotStartDate" type="date" className="min-h-11" />
          </div>

          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          )}

          <div className="space-y-3 pt-1 sm:col-span-2">
            <Button
              type="submit"
              size="lg"
              loading={status === "sending"}
              loadingLabel="Submitting request…"
              className="min-h-11 w-full sm:w-auto"
            >
              {submitLabel}
            </Button>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Zero setup fees • No change to existing clinic numbers • Cancel anytime</span>
            </p>
          </div>
        </form>
      )}
    </section>
  );
}
