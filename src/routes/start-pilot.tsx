import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { formatInr } from "@/components/integrations/InteractiveRoiCalculator";
import { formatUtmSummary, getStoredUtmParams, trackLeadConversion } from "@/lib/analytics";
import { emptyClinic, stepError, type ClinicInput } from "@/lib/clinic";
import { readStoredRoiPilotContext, type StoredRoiPilotContext } from "@/lib/pilot-setup";
import { submitPilotSetupFn } from "@/lib/pilot-setup.functions";
import { cn } from "@/lib/utils";

const PAGE_URL = "https://conversationalaistudio.online/start-pilot";
const PAGE_TITLE = "Start My Pilot — Set Up Your Clinic AI Assistant & Portal | Mirai";
const PAGE_DESCRIPTION =
  "Submit your clinic details, opening hours, doctors, and consultation fees to launch your clinic portal immediately and request pilot activation for your 24/7 AI assistant.";

export const Route = createFileRoute("/start-pilot")({
  staticData: { sitemap: true, sitemapPriority: 0.9 },
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: PAGE_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
  }),
  component: StartPilotPage,
});

const WIZARD_STEPS = [
  { id: 0, title: "Clinic & contact", subtitle: "Basic clinic info and your contact details" },
  { id: 1, title: "Opening hours", subtitle: "When patients can visit or book" },
  { id: 2, title: "Doctors & fees", subtitle: "Consulting doctors, timings and fees" },
] as const;

type CreatedPilotResult = {
  clinicId: string;
  clinicName: string;
  shortCode: string;
  portalToken: string;
  adminKey: string;
  adminPortalUrl: string;
  staffPortalUrl: string;
  bookingUrl: string;
  ownerEmailSent: boolean;
};

function StartPilotPage() {
  const { user } = useAuth();
  const submitPilot = useServerFn(submitPilotSetupFn);

  const [step, setStep] = useState(0);
  const [clinic, setClinic] = useState<ClinicInput>(() => emptyClinic());
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("Owner / Doctor");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CreatedPilotResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<"admin" | "staff" | null>(null);
  const [roiContext, setRoiContext] = useState<StoredRoiPilotContext | null>(null);

  useEffect(() => {
    setRoiContext(readStoredRoiPilotContext());
  }, []);

  useEffect(() => {
    if (user?.email && !contactEmail) {
      setContactEmail(user.email);
    }
  }, [user?.email, contactEmail]);

  const setField = <K extends keyof ClinicInput>(k: K, v: ClinicInput[K]) =>
    setClinic((prev) => ({ ...prev, [k]: v }));

  function validateStep(stepIndex: number): string | null {
    if (stepIndex === 0) {
      if (!clinic.name.trim()) return "Please enter your clinic or business name.";
      if (clinic.phone.trim().length < 7) return "Please enter your clinic appointments phone number.";
      if (clinic.address.trim().length < 3) return "Please enter your clinic address or locality.";
      if (contactName.trim().length < 2) return "Please enter your name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
        return "Please enter a valid email address so we can send your portal links and approval update.";
      }
      return null;
    }
    return stepError(stepIndex, clinic);
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      toast.error(err);
      return;
    }
    setStep((s) => Math.min(2, s + 1));
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const idx of [0, 1, 2]) {
      const err = validateStep(idx);
      if (err) {
        setStep(idx);
        toast.error(err);
        return;
      }
    }

    setSubmitting(true);
    try {
      const rawUtm = formatUtmSummary(getStoredUtmParams()) ?? "";
      const attributionParts = [rawUtm, roiContext?.summary].filter(Boolean);
      const utmSummary = attributionParts.join(" | ").slice(0, 300);
      const res = await submitPilot({
        data: {
          contactName: contactName.trim(),
          contactRole: contactRole.trim() || "Owner / Doctor",
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim() || clinic.phone.trim(),
          clinic: {
            ...clinic,
            email: clinic.email.trim() || contactEmail.trim(),
          },
          submittedByUserId: user?.id,
          utmSummary,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
          website: honeypot,
        },
      });
      trackLeadConversion({
        sourcePage: "/start-pilot",
        ...(roiContext ? { estimatedValueInr: roiContext.monthlyTechCost } : {}),
      });
      setResult(res);
      toast.success("Your clinic portal is ready!");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not set up your pilot portal. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyUrl(url: string, key: "admin" | "staff") {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      toast.success(key === "admin" ? "Clinic Admin Portal link copied" : "Staff Portal link copied");
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Couldn't copy link");
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicSiteHeader current="start-pilot" />

      <main className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        {result ? (
          <section
            aria-labelledby="pilot-ready-title"
            className="space-y-6 rounded-2xl border border-emerald-500/40 bg-card p-6 shadow-sm sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    <Clock3 className="h-3.5 w-3.5" />
                    Portal live · AI assistant pending approval
                  </span>
                  <h1
                    id="pilot-ready-title"
                    className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
                  >
                    Your portal for {result.clinicName} is ready!
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Your Clinic Admin &amp; Front-Desk Portals are up and running right now.
                    {result.ownerEmailSent
                      ? ` We also emailed these private links to ${contactEmail.trim()}.`
                      : " Bookmark the links below so your team always has quick access."}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12">
                <Link
                  to="/portal/$token"
                  params={{ token: result.portalToken }}
                  search={{ admin: result.adminKey }}
                >
                  Open my Clinic Admin Portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <Link
                  to="/portal/$token"
                  params={{ token: result.portalToken }}
                  search={{ admin: undefined }}
                >
                  Preview Staff Portal
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Clinic Admin Portal (Private)</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyUrl(result.adminPortalUrl, "admin")}
                  >
                    {copiedKey === "admin" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "admin" ? "Copied" : "Copy"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  For chief doctors &amp; managers: update doctors, timings, fees, FAQs, and manage
                  incoming appointment requests.
                </p>
                <p className="truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                  {result.adminPortalUrl}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Front-Desk Staff Portal</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyUrl(result.staffPortalUrl, "staff")}
                  >
                    {copiedKey === "staff" ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "staff" ? "Copied" : "Copy"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Share with receptionists to confirm or reschedule appointment requests — clinic
                  settings stay locked.
                </p>
                <p className="truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                  {result.staffPortalUrl}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  What happens next? Fast approval before going live
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Our team has been notified to review your submission for{" "}
                  <strong className="text-foreground">{result.clinicName}</strong> (code{" "}
                  <span className="font-mono text-foreground">{result.shortCode}</span>). Once
                  approved, your 24/7 AI assistant will immediately go live on your clinic booking
                  page, WhatsApp, phone line, and AI assistants — and we&apos;ll send your live
                  links to <strong className="text-foreground">{contactEmail.trim()}</strong>.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {/* Header */}
            <section className="space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Rocket className="h-3.5 w-3.5" />
                2-minute self-serve pilot setup
              </p>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="max-w-2xl space-y-2">
                  <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                    Set up your clinic&apos;s AI assistant &amp; portal
                  </h1>
                  <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                    Share your clinic hours, doctors, and fees below. Your Clinic Admin &amp; Staff
                    Portal will be ready immediately — and our team will approve &amp; activate your
                    live 24/7 AI assistant shortly.
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm" className="w-fit shrink-0">
                  <a href="/#contact-us">Prefer a walkthrough? Contact us</a>
                </Button>
              </div>

              {roiContext && roiContext.netMonthlyProfit > 0 && (
                <div
                  data-testid="start-pilot-roi-context"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm"
                >
                  <span className="text-foreground">
                    Your estimated upside:{" "}
                    <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                      {formatInr(roiContext.netMonthlyProfit)}/month
                    </strong>{" "}
                    ({formatInr(roiContext.annualNetProfit)}/year) in recovered clinic profit.
                  </span>
                  <Link
                    to="/roi-calculator"
                    className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                  >
                    Edit estimate
                  </Link>
                </div>
              )}

              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                {[
                  {
                    icon: Stethoscope,
                    title: "1. Enter clinic info",
                    text: "Hours, doctors, fees & contact details.",
                  },
                  {
                    icon: Sparkles,
                    title: "2. Portal ready right away",
                    text: "Open your private admin & staff portal immediately.",
                  },
                  {
                    icon: ShieldCheck,
                    title: "3. Approved & activated",
                    text: "Quick verification unlocks WhatsApp, web, phone & AI.",
                  },
                ].map(({ icon: Icon, title, text }) => (
                  <div
                    key={title}
                    className="flex items-start gap-2.5 rounded-xl border border-border bg-card/60 p-3.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">{title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Stepper + Form */}
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
            >
              <ol className="grid grid-cols-3 gap-2 text-xs">
                {WIZARD_STEPS.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      disabled={submitting || s.id > step}
                      onClick={() => setStep(s.id)}
                      className={cn(
                        "min-h-11 w-full border-t-2 pt-2 text-left transition-colors disabled:opacity-50",
                        s.id <= step
                          ? "border-primary text-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      <span className="font-mono font-semibold">0{s.id + 1}</span>{" "}
                      <span className="font-medium">{s.title}</span>
                    </button>
                  </li>
                ))}
              </ol>

              <div>
                <h2 className="text-lg font-semibold sm:text-xl">{WIZARD_STEPS[step]?.title}</h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {WIZARD_STEPS[step]?.subtitle}
                </p>
              </div>

              {step === 0 && (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Clinic / Business name *">
                      <Input
                        value={clinic.name}
                        onChange={(e) => setField("name", e.target.value)}
                        placeholder="e.g. Sunrise Family Clinic"
                        maxLength={160}
                        required
                      />
                    </Field>
                    <Field label="Clinic appointments phone *">
                      <Input
                        type="tel"
                        value={clinic.phone}
                        onChange={(e) => setField("phone", e.target.value)}
                        placeholder="+91 98765 43210"
                        maxLength={40}
                        required
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Clinic address & city *">
                        <Input
                          value={clinic.address}
                          onChange={(e) => setField("address", e.target.value)}
                          placeholder="e.g. 2nd Floor, Kondapur Main Road, Hyderabad"
                          maxLength={400}
                          required
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="Google Maps link (optional)">
                        <Input
                          type="url"
                          value={clinic.map_url}
                          onChange={(e) => setField("map_url", e.target.value)}
                          placeholder="https://maps.app.goo.gl/…"
                          maxLength={400}
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="border-t border-border pt-5">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Your details (for portal access &amp; approval notification)
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Your full name *">
                        <Input
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Dr. Ananya Sharma"
                          maxLength={120}
                          required
                        />
                      </Field>
                      <Field label="Your role at the clinic">
                        <Input
                          value={contactRole}
                          onChange={(e) => setContactRole(e.target.value)}
                          placeholder="Owner / Chief Doctor / Manager"
                          maxLength={80}
                        />
                      </Field>
                      <Field label="Work email *">
                        <Input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="doctor@yourclinic.com"
                          maxLength={254}
                          required
                        />
                      </Field>
                      <Field label="Your WhatsApp / mobile (optional)">
                        <Input
                          type="tel"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="Same as clinic phone if left blank"
                          maxLength={40}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {clinic.hours.map((h, i) => {
                    const setDay = (p: Partial<typeof h>) =>
                      setField(
                        "hours",
                        clinic.hours.map((x, j) => (j === i ? { ...x, ...p } : x)),
                      );
                    const setSlot = (k: number, p: Partial<(typeof h.slots)[number]>) =>
                      setDay({
                        slots: h.slots.map((s, m) => (m === k ? { ...s, ...p } : s)),
                      });
                    return (
                      <div
                        key={h.day}
                        className="grid grid-cols-[5.5rem_auto_minmax(0,1fr)] items-start gap-3 p-3 sm:grid-cols-[7.5rem_auto_minmax(0,1fr)]"
                      >
                        <span className="pt-2 text-sm font-medium">{h.day}</span>
                        <Switch
                          className="mt-2"
                          checked={h.open}
                          aria-label={`${h.day} open`}
                          onCheckedChange={(open) => setDay({ open })}
                        />
                        {h.open ? (
                          <div className="min-w-0 space-y-2">
                            {h.slots.map((s, k) => (
                              <div key={k} className="flex min-w-0 items-center gap-2">
                                <Input
                                  type="time"
                                  value={s.from}
                                  aria-label={`${h.day} slot ${k + 1} opens`}
                                  onChange={(e) => setSlot(k, { from: e.target.value })}
                                />
                                <span className="text-muted-foreground">–</span>
                                <Input
                                  type="time"
                                  value={s.to}
                                  aria-label={`${h.day} slot ${k + 1} closes`}
                                  onChange={(e) => setSlot(k, { to: e.target.value })}
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Remove ${h.day} slot ${k + 1}`}
                                  disabled={h.slots.length === 1}
                                  onClick={() =>
                                    setDay({ slots: h.slots.filter((_, m) => m !== k) })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const last = h.slots[h.slots.length - 1]?.to ?? "09:00";
                                setDay({
                                  slots: [
                                    ...h.slots,
                                    { from: last < "17:00" ? "17:00" : last, to: "20:00" },
                                  ],
                                });
                              }}
                            >
                              <Plus className="h-4 w-4" /> Add evening/second slot
                            </Button>
                          </div>
                        ) : (
                          <span className="pt-2 text-sm text-muted-foreground">Closed</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {clinic.doctors.map((d, i) => {
                      const upd = (p: Partial<typeof d>) =>
                        setField(
                          "doctors",
                          clinic.doctors.map((x, j) => (j === i ? { ...x, ...p } : x)),
                        );
                      return (
                        <div
                          key={i}
                          className="grid gap-3 rounded-xl border border-border bg-background/50 p-3 sm:grid-cols-[1fr_1fr_1fr_7rem_auto] sm:items-end"
                        >
                          <Field label="Doctor name *">
                            <Input
                              value={d.name}
                              onChange={(e) => upd({ name: e.target.value })}
                              placeholder="Dr. Meera Patel"
                              maxLength={120}
                            />
                          </Field>
                          <Field label="Specialty">
                            <Input
                              value={d.specialty}
                              onChange={(e) => upd({ specialty: e.target.value })}
                              placeholder="Pediatrics / Dental"
                              maxLength={200}
                            />
                          </Field>
                          <Field label="Days & times">
                            <Input
                              value={d.days}
                              onChange={(e) => upd({ days: e.target.value })}
                              placeholder="Mon–Sat 10 AM – 6 PM"
                              maxLength={160}
                            />
                          </Field>
                          <Field label="Fee *">
                            <Input
                              value={d.fee}
                              onChange={(e) => upd({ fee: e.target.value })}
                              placeholder="₹600"
                              maxLength={40}
                            />
                          </Field>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove doctor"
                            disabled={clinic.doctors.length === 1}
                            onClick={() =>
                              setField(
                                "doctors",
                                clinic.doctors.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setField("doctors", [
                          ...clinic.doctors,
                          { name: "", specialty: "", days: "", fee: "" },
                        ])
                      }
                    >
                      <Plus className="h-4 w-4" /> Add another doctor
                    </Button>
                  </div>

                  <div className="grid gap-4 pt-2 sm:grid-cols-2">
                    <Field label="Emergency phone (optional)">
                      <Input
                        type="tel"
                        value={clinic.emergency_phone}
                        onChange={(e) => setField("emergency_phone", e.target.value)}
                        placeholder="Optional after-hours emergency line"
                        maxLength={40}
                      />
                    </Field>
                    <Field label="Insurance accepted (optional)">
                      <Input
                        value={clinic.insurance}
                        onChange={(e) => setField("insurance", e.target.value)}
                        placeholder="Star Health, HDFC ERGO…"
                        maxLength={1000}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Common patient questions / notes (optional)">
                        <Textarea
                          rows={3}
                          value={clinic.notes}
                          onChange={(e) => setField("notes", e.target.value)}
                          placeholder="Parking availability, walk-in policy, lab tests, vaccinations, or languages spoken…"
                          maxLength={4000}
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Your Clinic Admin &amp; Staff Portal will be live immediately on submission.
                      To keep our pilot infrastructure protected, a super admin reviews and approves
                      each clinic before activating the live AI assistant on WhatsApp, website,
                      phone, and AI channels.
                    </span>
                  </div>
                </div>
              )}

              {/* Anti-spam honeypot */}
              <input
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={step === 0 || submitting}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>

                {step < 2 ? (
                  <Button type="button" onClick={handleNext} className="min-h-11">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    loading={submitting}
                    loadingLabel="Creating your portal…"
                    className="min-h-11"
                  >
                    <Rocket className="h-4 w-4" />
                    Create my pilot portal
                  </Button>
                )}
              </div>
            </form>
          </div>
        )}
      </main>

      <PublicSiteFooter />
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
