import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarCheck,
  Check,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Globe,
  HelpCircle,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { ClaimBusinessModal } from "@/components/clinic/ClaimBusinessModal";
import { Button } from "@/components/ui/button";
import { buildClinicSlug } from "@/lib/ai-booking";
import { buildClinicSeoMeta } from "@/lib/clinic-seo";
import { assistantClock } from "@/lib/assistant-speech";
import { DAYS, type ClinicInput } from "@/lib/clinic";
import { parseClinicNotes } from "@/lib/clinic-form-helpers";
import { downloadBookingQrPng } from "@/lib/qr-download";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";

const DEFAULT_DOCTORS = [
  {
    name: "Dr. Anika Rao",
    specialty: "Family Medicine & General Physician",
    days: "Mon–Sat · 10:00 AM – 1:00 PM, 5:00 PM – 8:00 PM",
    fee: "₹600",
  },
  {
    name: "Dr. Rohan Mehta",
    specialty: "Child Health & Paediatrics",
    days: "Mon–Sat · 5:00 PM – 8:00 PM",
    fee: "₹700",
  },
];

const DEFAULT_HOURS = DAYS.map((day) => ({
  day,
  open: day !== "Sunday",
  slots: [
    { from: "10:00", to: "13:00" },
    { from: "17:00", to: "20:00" },
  ],
}));

const SERVICES = [
  {
    icon: Stethoscope,
    title: "Outpatient Consultations",
    text: "Routine check-ups, acute care, and follow-up visits with clear doctor schedules and transparent fees.",
  },
  {
    icon: ShieldCheck,
    title: "Preventive Care & Treatments",
    text: "Dedicated care plans, specialist guidance, and timely answers to common patient questions.",
  },
  {
    icon: CalendarCheck,
    title: "24/7 Appointment Requests",
    text: "Patients can request slots any time via the website bubble, WhatsApp, or phone.",
  },
] as const;

const WEBSITE_ASSISTANT_POINTS = [
  {
    icon: Clock3,
    title: "Answers at any hour",
    text: "Doctor timings, consultation fees, services, directions and FAQs — in typed chat or spoken voice, even when the front office is closed.",
  },
  {
    icon: CalendarCheck,
    title: "Collects requests, not just answers",
    text: "Asks the patient's name, preferred doctor and preferred slot, then sends the request to your staff for confirmation.",
  },
  {
    icon: MessageCircle,
    title: "Carries context across channels",
    text: "A visitor who starts in the website bubble can continue on WhatsApp or phone without repeating themselves.",
  },
  {
    icon: ShieldCheck,
    title: "Keeps safety boundaries",
    text: "Medical advice and symptoms go to the doctor, and urgent emergencies are directed to 108.",
  },
] as const;

function openAssistantBubble() {
  const toggle = document.querySelector<HTMLButtonElement>("[data-site-assistant-toggle]");
  if (toggle && toggle.getAttribute("aria-label") !== "Close chat") toggle.click();
}

function whatsappAssistantHref(shortCode?: string) {
  const clean = shortCode?.trim().toUpperCase();
  if (!clean) return WHATSAPP_ASSISTANT_URL;
  return `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${clean}`)}`;
}

export function WebAgentStorefront({
  clinic,
  isDemoPreview = false,
}: {
  clinic?:
    | (Partial<ClinicInput> & {
        id?: string;
        shortCode?: string;
        claimStatus?: "unclaimed" | "pending" | "claimed";
      })
    | undefined;
  isDemoPreview?: boolean;
}) {
  const doctors = clinic?.doctors?.length ? clinic.doctors : DEFAULT_DOCTORS;
  const hours = clinic?.hours?.length ? clinic.hours : DEFAULT_HOURS;
  const clinicName = clinic?.name?.trim() || "Your Clinic Website";
  const address =
    clinic?.address?.trim() ||
    "Suite 204, Willow Health Centre, Green Park Neighbourhood, Hyderabad (Illustrative address)";
  const mapUrl = clinic?.map_url?.trim();
  const clinicPhone = clinic?.phone?.trim();
  const insurance = clinic?.insurance?.trim();
  const shortCode = clinic?.shortCode?.trim();
  const [localClaimStatus, setLocalClaimStatus] = useState<"unclaimed" | "pending" | "claimed">(
    clinic?.claimStatus ?? "unclaimed",
  );
  const claimStatus =
    clinic?.claimStatus === "claimed"
      ? "claimed"
      : localClaimStatus === "pending"
        ? "pending"
        : (clinic?.claimStatus ?? "unclaimed");
  const waHref = isDemoPreview ? WHATSAPP_ASSISTANT_URL : whatsappAssistantHref(shortCode);
  const { overview, faqs } = parseClinicNotes(clinic?.notes ?? "");
  const [quickPrompt, setQuickPrompt] = useState("I want an appointment for tomorrow at 11 AM");
  const [copiedBookingLink, setCopiedBookingLink] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const bookingSlug =
    !isDemoPreview && clinic?.name && shortCode ? buildClinicSlug(clinic.name, shortCode) : null;
  const bookingPath = bookingSlug ? `/c/${encodeURIComponent(bookingSlug)}` : "/web-agent";
  const bookingUrl = `https://conversationalaistudio.online${bookingPath}`;
  const displayBookingUrl = bookingUrl.replace(/^https?:\/\//, "");
  const qrCtaText = "Scan QR code to initiate appointment booking";
  const trimmedPrompt = quickPrompt.trim() || "I want an appointment for tomorrow at 11 AM";
  const miraiPrefillHref = `${bookingPath}?prompt=${encodeURIComponent(trimmedPrompt)}`;
  const aiModeQuery = `${trimmedPrompt} at ${clinicName} (${bookingUrl})`;
  const googleAiModeHref = `https://www.google.com/search?udm=50&q=${encodeURIComponent(aiModeQuery)}`;

  const handleCopyBookingLink = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopiedBookingLink(true);
      toast.success("Booking link copied");
      window.setTimeout(() => setCopiedBookingLink(false), 1800);
    } catch {
      toast.error("Couldn't copy the link. Please copy it manually.");
    }
  };

  const handleDownloadQr = async () => {
    const svgElement = qrContainerRef.current?.querySelector("svg");
    if (!svgElement) {
      toast.error("QR code is not ready yet. Please try again.");
      return;
    }
    setDownloadingQr(true);
    try {
      await downloadBookingQrPng({
        svgElement,
        clinicName,
        ctaText: qrCtaText,
        displayUrl: displayBookingUrl,
        fileName: `${bookingSlug ?? "clinic"}-booking-qr`,
      });
      toast.success("Booking QR code downloaded");
    } catch {
      toast.error("Couldn't download the QR code. Please try again.");
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleOpenGemini = async () => {
    try {
      await navigator.clipboard.writeText(aiModeQuery);
      toast.success("Prompt copied — paste it into Gemini!");
    } catch {
      toast.info("Opening Gemini — paste your appointment request there.");
    }
    window.open("https://gemini.google.com/app", "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      {isDemoPreview && (
        <div className="border-b border-primary/30 bg-primary/10 px-4 py-2.5 text-xs sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                The website assistant we add to your clinic&apos;s site — below is a fictional
                sample clinic. Click the{" "}
                <button
                  type="button"
                  onClick={openAssistantBubble}
                  className="underline decoration-primary underline-offset-4 hover:text-primary"
                >
                  Ask Mirai bubble at the bottom right
                </button>{" "}
                to try chat &amp; voice.
              </span>
            </p>
            <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
              <Link to="/">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Studio
              </Link>
            </Button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 shadow-xs backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Stethoscope className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{clinicName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {isDemoPreview
                  ? `Fictional preview${shortCode ? ` · Code: ${shortCode}` : ""}`
                  : address}
              </p>
            </div>
          </div>
          <nav
            aria-label="Clinic website"
            className="hidden items-center gap-5 text-sm text-muted-foreground sm:flex"
          >
            <a href="#services" className="hover:text-foreground">
              Services
            </a>
            <a href="#doctors" className="hover:text-foreground">
              Doctors
            </a>
            <a href="#visit" className="hover:text-foreground">
              Hours &amp; Location
            </a>
            <a href="#booking-qr" className="hover:text-foreground">
              Booking QR
            </a>
            {faqs.length > 0 && (
              <a href="#faqs" className="hover:text-foreground">
                FAQs
              </a>
            )}
          </nav>
          <Button size="sm" className="shrink-0" onClick={openAssistantBubble}>
            <MessageCircle className="h-4 w-4" />
            Book / Ask
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 pb-28 pt-10 sm:px-6 sm:pt-14">
        <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
                <Globe className="h-3.5 w-3.5 text-primary" />
                {isDemoPreview
                  ? "Website assistant · Live sample clinic demo"
                  : `${shortCode ? `Code: ${shortCode} · ` : ""}24/7 Appointment Assistant`}
              </p>
              {!isDemoPreview && claimStatus === "claimed" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified Clinic
                </span>
              )}
            </div>
            <h1 className="text-3xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">
              {isDemoPreview
                ? "A 24/7 chat & voice assistant for your clinic's website."
                : buildClinicSeoMeta({
                    name: clinicName,
                    address: clinic?.address?.trim() || "",
                    doctors: clinic?.doctors ?? [],
                    notes: clinic?.notes ?? "",
                  }).h1}
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              {isDemoPreview
                ? "Mirai sits in an expandable bubble in the bottom-right corner of your clinic's website and answers visitors at any hour — typed chat or spoken voice. She covers doctor timings, consultation fees, directions and common questions, collects the patient's name, preferred doctor and slot, and passes every request to your staff for confirmation."
                : overview ||
                  `Ask about doctor timings, consultation fees, or request an appointment at ${clinicName} anytime via the web assistant bubble, WhatsApp, or phone.`}
            </p>
            {isDemoPreview && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                The clinic shown below is fictional, built only for this live demonstration —
                every name, doctor, address and fee is made up. Try the bubble, then tell us what
                you would like answered on your own clinic's website.
              </p>
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button size="lg" className="h-12" onClick={openAssistantBubble}>
                <Mic className="h-4 w-4" />
                Open Web Assistant Bubble
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <a href={waHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  {isDemoPreview ? "Try on WhatsApp" : "Chat on WhatsApp"}
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <a href={PHONE_ASSISTANT_URL}>
                  <Phone className="h-4 w-4" />
                  Call {PHONE_ASSISTANT_DISPLAY}
                </a>
              </Button>
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-lg">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Quick appointment prompt
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Edit or tap a prompt to launch a pre-filled booking chat in a new tab.
              </p>
              <textarea
                rows={2}
                aria-label="Pre-filled appointment prompt"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                className="mt-3 w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  "I want an appointment for tomorrow at 11 AM",
                  "Any evening slot available today?",
                  "What are the doctor timings and consultation fee?",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuickPrompt(preset)}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="mt-3.5 flex flex-col gap-2">
                <Button asChild className="h-11 w-full">
                  <a href={miraiPrefillHref} target="_blank" rel="noopener noreferrer">
                    <Send className="h-4 w-4" />
                    Book with Mirai (New Tab)
                    <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                  </a>
                </Button>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button asChild variant="outline" size="sm" className="h-10 text-xs">
                    <a href={googleAiModeHref} target="_blank" rel="noopener noreferrer">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Google AI Mode
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 text-xs"
                    onClick={() => void handleOpenGemini()}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Copy &amp; Open Gemini
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {isDemoPreview ? "How to test this page" : "How to book or ask"}
              </p>
              <ol className="mt-3 space-y-2.5 text-xs text-muted-foreground">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                    1
                  </span>
                  <span>
                    Tap <strong className="text-foreground">Book with Mirai</strong> above or the{" "}
                    <strong className="text-foreground">Ask Mirai</strong> bubble at bottom right.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                    2
                  </span>
                  <span>
                    Ask about doctor timings, fees, or tap{" "}
                    <strong className="text-foreground">Talk to Mirai</strong> for live browser voice.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[11px] font-semibold text-primary">
                    3
                  </span>
                  <span>
                    Share your phone number to see WhatsApp and phone call context carry over
                    seamlessly.
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {isDemoPreview && (
          <section className="space-y-5 rounded-2xl border border-border bg-card/60 p-6 sm:p-8">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                What the website assistant does for your clinic
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                We set the assistant up on your existing website — you keep your domain, design
                and phone number. Visitors get answers in seconds, and your staff keep control of
                every appointment, connected to our{" "}
                <Link
                  to="/"
                  className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  conversational doctor appointment booking
                </Link>{" "}
                system across web, WhatsApp, and phone.
              </p>
            </div>
            <ul className="grid gap-4 md:grid-cols-2">
              {WEBSITE_ASSISTANT_POINTS.map((point) => (
                <li
                  key={point.title}
                  className="space-y-1.5 rounded-xl border border-border bg-background p-4"
                >
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <point.icon className="h-4 w-4 shrink-0 text-primary" />
                    {point.title}
                  </span>
                  <p className="text-sm leading-relaxed text-muted-foreground">{point.text}</p>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Everything below this point is the fictional sample clinic used for this live
              demonstration — it is not a real clinic listing.
            </p>
          </section>
        )}

        <section
          id="booking-qr"
          aria-labelledby="booking-qr-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
            <div className="flex flex-col items-center gap-2.5">
              <div
                ref={qrContainerRef}
                className="rounded-2xl border border-border bg-white p-4 shadow-sm"
              >
                <QRCodeSVG
                  value={bookingUrl}
                  size={176}
                  level="M"
                  title={`${clinicName} appointment booking QR code`}
                />
              </div>
              <p className="text-center text-xs font-medium text-muted-foreground">
                {qrCtaText}
              </p>
            </div>

            <div className="min-w-0 space-y-3.5 text-center sm:text-left">
              <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-primary">
                <QrCode className="h-3.5 w-3.5" />
                {isDemoPreview
                  ? "Appointment booking QR code (Sample)"
                  : "Appointment booking QR code"}
              </p>
              <h2
                id="booking-qr-heading"
                className="text-xl font-semibold tracking-tight sm:text-2xl"
              >
                {qrCtaText}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Point any phone camera at this QR code to open {clinicName}&apos;s 24/7
                appointment booking page. Download and share it at your reception desk, on
                posters, visiting cards, or WhatsApp so visitors can book future appointments
                anytime.
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {displayBookingUrl}
              </p>
              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  loading={downloadingQr}
                  loadingLabel="Preparing QR…"
                  onClick={() => void handleDownloadQr()}
                >
                  <Download className="h-4 w-4" />
                  Download QR (PNG)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyBookingLink()}
                >
                  {copiedBookingLink ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedBookingLink ? "Copied link" : "Copy booking link"}
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section id="services" className="space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight">Clinic Services</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {SERVICES.map((service) => (
              <div
                key={service.title}
                className="space-y-2.5 rounded-xl border border-border bg-card/70 p-5"
              >
                <service.icon className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">{service.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{service.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="doctors" className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">
                {isDemoPreview ? "Consulting Doctors (Sample)" : "Consulting Doctors"}
              </h2>
            </div>
            <ul className="divide-y divide-border">
              {doctors.map((doc) => (
                <li
                  key={doc.name}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{doc.name}</p>
                    <p className="text-xs text-muted-foreground">{doc.specialty}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{doc.days}</p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-medium">{doc.fee}</span>
                </li>
              ))}
            </ul>
          </div>

          <div id="visit" className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Clock3 className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">
                {isDemoPreview ? "Hours & Location (Sample)" : "Hours & Location"}
              </h2>
            </div>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {hours.map((h) => (
                <li key={h.day} className="flex justify-between gap-3">
                  <strong className="font-medium text-foreground">{h.day}:</strong>
                  <span className="text-right">
                    {h.open
                      ? h.slots
                          .map((s) => `${assistantClock(s.from)} – ${assistantClock(s.to)}`)
                          .join(", ")
                      : "Closed (24/7 assistant still captures requests)"}
                  </span>
                </li>
              ))}
            </ul>
            <div className="space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="space-y-1">
                  <p>{address}</p>
                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Open in Google Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              {!isDemoPreview && clinicPhone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-primary" />
                  <a href={`tel:${clinicPhone}`} className="hover:text-foreground hover:underline">
                    {clinicPhone}
                  </a>
                </div>
              )}
              {insurance && (
                <div className="flex items-start gap-2.5 pt-1 text-sm text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">
                      Insurance &amp; Payments:
                    </strong>{" "}
                    {insurance}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {faqs.length > 0 && (
          <section id="faqs" className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Frequently Asked Questions</h2>
              </div>
              <button
                type="button"
                onClick={openAssistantBubble}
                className="text-xs font-medium text-primary hover:underline"
              >
                Have another question? Ask Mirai →
              </button>
            </div>
            <dl className="divide-y divide-border">
              {faqs.map((faq, idx) => (
                <div
                  key={`${faq.question}-${idx}`}
                  className="flex items-start gap-3 py-4 first:pt-4 last:pb-0"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold text-secondary-foreground">
                    Q{idx + 1}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <dt className="font-medium text-foreground">{faq.question}</dt>
                    <dd className="text-sm leading-relaxed text-muted-foreground">{faq.answer}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        )}
        {!isDemoPreview && (clinic?.id || shortCode) && claimStatus !== "claimed" && (
          <section
            id="claim-business"
            aria-label="Claim this business"
            className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card/70 p-5 sm:flex-row sm:items-center sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Building2 className="h-4 w-4" />
              </span>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">
                  Own or manage {clinicName}?
                </h2>
                <p className="text-sm text-muted-foreground">
                  {claimStatus === "pending"
                    ? "A claim request for this clinic is currently under review by our team. Once verified, you'll receive access to the appointments portal and live clinic settings."
                    : "Claim this page to access your backend appointments portal, update doctor timings, consultation fees, and FAQs, or request a listing update."}
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <ClaimBusinessModal
                clinicIdOrSlug={clinic?.id || shortCode || ""}
                clinicName={clinicName}
                clinicPhone={clinicPhone}
                initialStatus={claimStatus}
                onSubmitted={() => setLocalClaimStatus("pending")}
              />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
