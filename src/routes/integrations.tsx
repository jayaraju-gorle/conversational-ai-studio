import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Database,
  FileSpreadsheet,
  Headphones,
  Layers,
  MessageCircle,
  Moon,
  PhoneCall,
  PhoneMissed,
  Plug,
  Rocket,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
  Webhook,
} from "lucide-react";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import {
  AeoFaqAccordion,
  buildIntegrationJsonLdScripts,
  type AeoFaqItem,
} from "@/components/integrations/AeoFaqAccordion";
import { ContactRequestForm } from "@/components/integrations/ContactRequestForm";
import {
  calculateClinicRoi,
  DEFAULT_AVG_CALL_MINUTES,
  DEFAULT_BOOKING_CONVERSION_PCT,
  DEFAULT_CONSULTATION_FEE_INR,
  DEFAULT_PHONE_CALLS_PER_MONTH,
  DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
  formatInr,
  formatRoiSummary,
  InteractiveRoiCalculator,
  type RoiCalculation,
} from "@/components/integrations/InteractiveRoiCalculator";
import { OmnichannelGrid } from "@/components/integrations/OmnichannelGrid";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";
import { trackDemoInteraction, trackEvent } from "@/lib/analytics";
import { saveStoredRoiPilotContext } from "@/lib/pilot-setup";

const PAGE_URL = "https://conversationalaistudio.online/integrations";
const PAGE_TITLE =
  "Clinic EMR Integrations: Eka Care, Practo Ray & HealthPlix | Mirai AI";
const PAGE_DESCRIPTION =
  "Add a 24/7 AI phone & WhatsApp receptionist alongside Eka Care, Practo Ray, HealthPlix, Excel, or a paper register. Zero EMR migration — calculate your clinic ROI.";

const OUTCOMES = [
  {
    icon: PhoneMissed,
    title: "Recover missed calls",
    body: "Busy lines during OPD rush, calls after 8 PM, and Sunday enquiries get answered instantly instead of going to the next clinic on Google.",
  },
  {
    icon: CalendarCheck,
    title: "Capture more bookings",
    body: "Mirai shares doctor timings and fees, then collects the patient's name, preferred slot, and phone number as a ready-to-confirm request.",
  },
  {
    icon: UserCheck,
    title: "Staff stays in control",
    body: "Every request lands on your reception's phone. They confirm in one tap and add it to your diary or EMR — no double booking.",
  },
] as const;

const STEPS = [
  {
    icon: Moon,
    title: "A patient calls or messages at 9:30 PM",
    body: "Your front desk is closed or the line is busy. Calls forward to Mirai only when your team can't pick up.",
  },
  {
    icon: Headphones,
    title: "Mirai answers in natural voice — in the patient's language",
    body: "Answers timings, fees, and directions in English, Telugu, Hindi and more, then captures the appointment request.",
  },
  {
    icon: CheckCircle2,
    title: "Your receptionist confirms in one tap",
    body: "The request appears in your staff portal with patient name, phone, doctor, and slot — ready to confirm the next morning.",
  },
] as const;

const PLATFORM_CARDS = [
  {
    to: "/eka-care" as const,
    name: "Eka Care",
    badge: "ABDM & EMR Friendly",
    summary:
      "Keep Eka Care for ABHA records, prescriptions, and billing. Mirai captures missed after-hours and busy-line calls.",
    cta: "Eka Care guide",
  },
  {
    to: "/practo-ray" as const,
    name: "Practo Ray",
    badge: "Modern IVR Upgrade",
    summary:
      "Keep Practo Ray for your diary while replacing rigid 'Press 1, Press 2' IVR menus with natural conversation.",
    cta: "Practo Ray guide",
  },
  {
    to: "/healthplix" as const,
    name: "HealthPlix",
    badge: "Doctor Chamber + Front Desk",
    summary:
      "HealthPlix assists inside the consultation chamber. Mirai answers calls and WhatsApp at the front desk 24/7.",
    cta: "HealthPlix guide",
  },
] as const;

const HUB_FAQS: readonly AeoFaqItem[] = [
  {
    question: "How does Mirai work alongside Eka Care, Practo Ray, or HealthPlix?",
    answer:
      "Mirai acts as your 24/7 System of Engagement on phone, WhatsApp, and web while your existing EMR stays your clinical System of Record. Conditional call forwarding answers busy, unanswered, and after-hours calls and delivers structured appointment requests for your reception to confirm and log into your EMR.",
  },
  {
    question: "How quickly does Mirai pay for itself across phone and WhatsApp enquiries?",
    answer:
      "Mirai uses transparent usage-based pricing: ₹750/month platform + ₹6/minute phone voice runtime + ₹0.15 per inbound WhatsApp conversation. For a typical clinic handling 175 monthly enquiries (70 two-minute calls + 105 WhatsApp chats, ~₹1,606/month), recovering just 2 to 4 consultations covers the full monthly cost.",
  },
  {
    question: "Do I need clinic software or an EMR to use Mirai?",
    answer:
      "No. Mirai works for clinics using a paper register, Excel, a hospital HMS, or any EMR. Requests appear in a simple mobile staff portal, so you can start without any software.",
  },
  {
    question: "Does Mirai replace our existing EMR or practice management software?",
    answer:
      "No. Mirai handles patient conversations on phone, WhatsApp, and web. Your existing software stays the single source of truth for medical records, billing, and ABDM/ABHA compliance.",
  },
  {
    question: "Do we need to change our clinic phone number or migrate patient data?",
    answer:
      "No data migration and no number change. You keep your existing clinic number and use conditional call forwarding (busy, unanswered, or after-hours) so Mirai answers only when your front desk cannot.",
  },
  {
    question: "How quickly can a clinic go live with a 2-week pilot?",
    answer:
      "Most clinics go live within 24 to 48 hours. We configure Mirai with your consultation hours, doctors, fees, directions, and FAQs with zero IT work from your team.",
  },
];

export const Route = createFileRoute("/integrations")({
  staticData: { sitemap: true, sitemapPriority: 0.9 },
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:url", content: PAGE_URL },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
    scripts: buildIntegrationJsonLdScripts(HUB_FAQS, {
      pageUrl: PAGE_URL,
      pageName: "Mirai Clinic EMR Integrations Hub",
      description: PAGE_DESCRIPTION,
      breadcrumbs: [
        { name: "Home", url: "https://conversationalaistudio.online/" },
        { name: "Clinic EMR Integrations", url: PAGE_URL },
      ],
      howTo: {
        name: "How to connect Mirai 24/7 AI Receptionist alongside your clinic EMR",
        description:
          "Enable 24/7 missed-call recovery alongside Eka Care, Practo Ray, HealthPlix, Excel, or a paper register in three steps.",
        steps: STEPS.map((s) => ({ name: s.title, text: s.body })),
      },
    }),
  }),
  component: IntegrationsHubPage,
});

function DemoButtons({
  sourceSuffix,
  onStartPilot,
}: {
  sourceSuffix: string;
  onStartPilot: () => void;
}) {
  const sourcePage = `/integrations${sourceSuffix}`;
  return (
    <div className="flex flex-wrap gap-2.5">
      <Button asChild size="lg" className="min-h-11">
        <Link to="/start-pilot" onClick={onStartPilot}>
          <Rocket className="h-4 w-4" />
          Start my free pilot
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="min-h-11">
        <a
          href={PHONE_ASSISTANT_URL}
          onClick={() => trackDemoInteraction({ channel: "phone", sourcePage })}
        >
          <PhoneCall className="h-4 w-4" />
          Hear a live call ({PHONE_ASSISTANT_DISPLAY})
        </a>
      </Button>
      <Button asChild size="lg" variant="outline" className="min-h-11">
        <a
          href={WHATSAPP_ASSISTANT_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackDemoInteraction({ channel: "whatsapp", sourcePage })}
        >
          <MessageCircle className="h-4 w-4" />
          Try on WhatsApp (&ldquo;TRY AURA&rdquo;)
        </a>
      </Button>
    </div>
  );
}

function IntegrationsHubPage() {
  const [roi, setRoi] = useState<RoiCalculation>(() =>
    calculateClinicRoi({
      avgConsultationFee: DEFAULT_CONSULTATION_FEE_INR,
      missedCallsPerMonth: DEFAULT_PHONE_CALLS_PER_MONTH,
      whatsappConversationsPerMonth: DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
      bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
      avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
    }),
  );

  const handleStartPilotClick = () => {
    saveStoredRoiPilotContext({
      summary: formatRoiSummary(roi),
      netMonthlyProfit: roi.netMonthlyProfit,
      annualNetProfit: roi.annualNetProfit,
      monthlyTechCost: roi.monthlyTechCost,
    });
    trackEvent("roi_start_pilot_click", {
      source_page: "/integrations",
      net_monthly_profit: roi.netMonthlyProfit,
      monthly_tech_cost: roi.monthlyTechCost,
      currency: "INR",
    });
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicSiteHeader current="integrations" />
      <main className="mx-auto max-w-6xl space-y-12 px-4 pb-24 pt-5 sm:space-y-14 sm:px-6 sm:pt-7">
        {/* Balanced 2-column Hero — utilizes full above-the-fold width with live coexistence architecture */}
        <section className="grid gap-7 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:gap-10">
          <div className="space-y-5">
            <div className="space-y-3.5">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.16em] text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Clinic EMR Coexistence &amp; 24/7 AI Front Desk
              </p>
              <h1 className="text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
                Add a 24/7 AI receptionist alongside your{" "}
                <span className="text-primary">existing clinic EMR</span> or register.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Keep Eka Care, Practo Ray, HealthPlix, Excel, or your paper register intact. Mirai
                answers missed patient calls and WhatsApp messages during OPD rush, after 8 PM, and
                on Sundays — then hands ready-to-confirm bookings to your staff.
              </p>
            </div>

            <DemoButtons sourceSuffix="#hero" onStartPilot={handleStartPilotClick} />

            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
              {[
                "Same clinic number",
                "Zero EMR data migration",
                "Live in 24–48 hours",
                "Free 2-week pilot",
              ].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Right-column visual coexistence blueprint — eliminates desktop above-the-fold void */}
          <aside
            aria-label="How Mirai connects alongside your clinic EMR"
            className="rounded-2xl border border-primary/25 bg-card p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                <Layers className="h-4 w-4 text-primary" />
                Zero-Change Coexistence Flow
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live 24/7
              </span>
            </div>

            <ol className="mt-4 space-y-3 text-sm">
              <li className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/70 p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <PhoneMissed className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    1. Missed calls &amp; WhatsApp enquiries
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Patients reach your existing number (~40% calls, ~60% WhatsApp) when reception
                    is busy or closed.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Headphones className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    2. Mirai answers in 1s (EN · HI · TE)
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Shares timings, consultation fees &amp; directions, then collects patient name,
                    doctor &amp; preferred slot.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/70 p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Database className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">
                    3. 1-tap reception approval → Your EMR
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {["Eka Care", "Practo Ray", "HealthPlix", "Excel / Register"].map((name) => (
                      <span
                        key={name}
                        className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            </ol>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/70 pt-3 text-center">
              <div className="rounded-lg bg-background/70 px-2 py-2">
                <p className="font-mono text-sm font-semibold text-primary">
                  {formatInr(roi.monthlyTechCost)}
                </p>
                <p className="text-[10px] text-muted-foreground">Typical / mo</p>
              </div>
              <div className="rounded-lg bg-background/70 px-2 py-2">
                <p className="font-mono text-sm font-semibold text-foreground">
                  {roi.breakevenVisits} visits
                </p>
                <p className="text-[10px] text-muted-foreground">Break-even</p>
              </div>
              <div className="rounded-lg bg-background/70 px-2 py-2">
                <p className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  {formatInr(roi.netMonthlyProfit)}
                </p>
                <p className="text-[10px] text-muted-foreground">Est. net / mo</p>
              </div>
            </div>
          </aside>
        </section>

        {/* Works with what you already use — primary EMR hub section */}
        <section aria-labelledby="platforms-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Plugs into your existing setup
            </p>
            <h2
              id="platforms-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Works with whatever your clinic uses today
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              No new software to learn and no data to migrate. Whether you run on an EMR, a hospital
              HMS, Excel, or a paper register, Mirai simply sits in front of your phone line and
              hands booked requests to your team.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {PLATFORM_CARDS.map((card) => (
              <article
                key={card.to}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-primary/50"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-semibold">
                      <Plug className="h-4 w-4 text-primary" />
                      Mirai + {card.name}
                    </h3>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                      {card.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {card.summary}
                  </p>
                </div>
                <Link
                  to={card.to}
                  className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  {card.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Database,
                title: "Any clinic EMR or HMS",
                body: "Your staff adds confirmed requests to your existing software in under 30 seconds.",
              },
              {
                icon: FileSpreadsheet,
                title: "Excel or paper register",
                body: "Use Mirai's zero-install mobile staff portal as your request inbox.",
              },
              {
                icon: Webhook,
                title: "Custom systems",
                body: "Push structured appointment requests into your own backend via webhooks.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="flex gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ROI calculator — dynamic cost + link to standalone /roi-calculator */}
        <div id="roi-calculator" className="scroll-mt-20">
          <InteractiveRoiCalculator
            sourcePage="/integrations"
            eyebrow="Missed-call revenue calculator"
            heading="How much revenue are missed calls costing your clinic?"
            subtitle="Adjust your consultation fee, missed calls, and booking rate. Both monthly revenue recovery and usage-based Mirai costs update live."
            onCalculationChange={setRoi}
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <p className="flex-1 text-sm text-foreground">
              Estimated net recovery:{" "}
              <strong className="font-mono text-primary">{formatInr(roi.netMonthlyProfit)}/mo</strong>{" "}
              at ~<strong className="font-mono">{formatInr(roi.monthlyTechCost)}/mo</strong>. Want
              the full cost comparison and breakdown?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" className="min-h-10">
                <Link to="/roi-calculator">
                  Open full ROI Calculator
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild className="min-h-10">
                <Link to="/start-pilot" onClick={handleStartPilotClick}>
                  <Rocket className="h-4 w-4" />
                  Start my free pilot
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Coexistence playbook */}
        <section aria-labelledby="architecture-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-primary">
              <Layers className="h-3.5 w-3.5" />
              The coexistence playbook
            </p>
            <h2
              id="architecture-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              System of Record vs. System of Engagement
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Your EMR keeps clinical records inside the clinic. Mirai handles patient conversations
              outside it — zero disruption for doctors, zero missed patients at the front desk.
              Learn more about our{" "}
              <Link
                to="/"
                className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
              >
                conversational doctor appointment booking
              </Link>{" "}
              platform.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <Database className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Inside your clinic
                  </p>
                  <h3 className="text-lg font-semibold">System of Record (Your EMR)</h3>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {[
                  "Digital prescriptions, lab orders, and clinical case sheets",
                  "Patient billing, invoices, and ABDM / ABHA health records",
                  "In-clinic OPD queue management and confirmed doctor diary",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-primary/35 bg-primary/5 p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Headphones className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
                    Outside &amp; after hours
                  </p>
                  <h3 className="text-lg font-semibold">System of Engagement (Mirai)</h3>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-foreground">
                {[
                  { icon: PhoneCall, text: "24/7 call answering on your existing clinic number" },
                  {
                    icon: MessageCircle,
                    text: "Two-way WhatsApp chats, voice notes, and website chat widget",
                  },
                  {
                    icon: Stethoscope,
                    text: "After-hours enquiry handling & structured slot capture for staff",
                  },
                  { icon: Clock3, text: "Conditional forwarding — answers only when staff can't" },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Outcomes */}
        <section aria-labelledby="outcomes-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              What changes for your clinic
            </p>
            <h2 id="outcomes-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Fewer missed patients. More confirmed appointments.
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {OUTCOMES.map(({ icon: Icon, title, body }) => (
              <article
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-xs"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              How it works
            </p>
            <h2 id="how-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              From missed call to booked appointment in three steps
            </h2>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, body }, index) => (
              <li
                key={title}
                className="relative rounded-2xl border border-border bg-card p-6 shadow-xs"
              >
                <span className="absolute right-5 top-5 font-mono text-xs text-muted-foreground">
                  0{index + 1}
                </span>
                <Icon className="h-6 w-6 text-primary" />
                <h3 className="mt-4 text-base font-semibold leading-snug">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Try it live */}
        <OmnichannelGrid sourcePage="/integrations" />

        <AeoFaqAccordion
          heading="Frequently asked questions"
          subtitle="How Mirai coexists alongside your clinic EMR, scales pricing with volume, and recovers missed calls."
          items={HUB_FAQS}
        />

        <ContactRequestForm
          defaultSoftware="None"
          sourcePage="/integrations"
          roiSummary={formatRoiSummary(roi)}
          estimatedValueInr={roi.monthlyTechCost}
          heading="Start recovering missed calls — free for 2 weeks"
          subtitle="Share your clinic details. We configure Mirai with your timings, doctors, and fees — usually within 24 to 48 hours. Works with or without existing clinic software."
        />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
