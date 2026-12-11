import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Headphones,
  MessageCircle,
  Moon,
  PhoneCall,
  PhoneMissed,
  Plug,
  ShieldCheck,
  Sparkles,
  UserCheck,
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
import { trackDemoInteraction, trackLandingView } from "@/lib/analytics";

const PAGE_URL = "https://conversationalaistudio.online/roi-calculator";
const PAGE_TITLE =
  "Clinic Missed-Call & WhatsApp ROI Calculator | 24/7 AI Receptionist for Indian Clinics — Mirai";
const PAGE_DESCRIPTION =
  "Calculate how much revenue missed patient calls and unanswered WhatsApp messages cost your clinic every month. Interactive INR ROI calculator with live usage-based AI cost & free 2-week pilot.";

const HOW_IT_WORKS_STEPS = [
  {
    icon: Moon,
    title: "Patient calls or WhatsApps during OPD rush, after 8 PM, or on Sunday",
    body: "Your clinic keeps its existing phone number. Conditional call forwarding routes missed calls to Mirai while WhatsApp chats and voice notes get instant 24/7 replies.",
  },
  {
    icon: Headphones,
    title: "Mirai answers naturally in English, Hindi, or Telugu",
    body: "Shares your approved doctor timings, consultation fees, and directions, then captures the patient's name, phone number, doctor, and preferred slot.",
  },
  {
    icon: CheckCircle2,
    title: "Reception confirms the booking in one tap",
    body: "Every captured request lands in your mobile staff portal so your receptionist confirms the slot and logs it in your diary or EMR — zero double booking.",
  },
] as const;

const COMPARISON_ROWS = [
  {
    metric: "Estimated Monthly Cost",
    missedCalls: "₹30,000–₹75,000+ lost consultations",
    extraStaff: "₹15,000–₹25,000 / month salary",
    mirai: "₹750 platform + ₹6/min voice + ₹0.15/WhatsApp (~₹1,100–₹3,000/mo)",
  },
  {
    metric: "Coverage Hours",
    missedCalls: "OPD desk hours only",
    extraStaff: "8–9 hrs/day, 6 days/week",
    mirai: "24/7 — after 8 PM, lunch hours & Sundays",
  },
  {
    metric: "Concurrent Calls",
    missedCalls: "Busy tone during rush hour",
    extraStaff: "1 caller at a time",
    mirai: "Unlimited simultaneous phone + WhatsApp enquiries",
  },
  {
    metric: "Languages Supported",
    missedCalls: "Depends on desk staff",
    extraStaff: "1–2 languages",
    mirai: "English, Hindi, Telugu & regional languages",
  },
  {
    metric: "EMR / Register Compatibility",
    missedCalls: "Manual callbacks",
    extraStaff: "Requires onboarding & training",
    mirai: "Works with Eka Care, Practo Ray, HealthPlix, Excel or paper register",
  },
  {
    metric: "Time to Go Live",
    missedCalls: "Immediate revenue leak",
    extraStaff: "2–4 weeks hiring",
    mirai: "24–48 hours · Free 2-week pilot",
  },
] as const;

const ROI_FAQS: readonly AeoFaqItem[] = [
  {
    question: "What is the typical phone vs. WhatsApp enquiry split for an Indian clinic?",
    answer:
      "Based on 2026 Indian healthcare enquiry benchmarks, blended outpatient clinics see roughly 40% phone calls and 60% WhatsApp conversations (for example, 70 missed calls + 105 WhatsApp chats across 175 monthly enquiries). Phone share is higher (~50%–53%) in General/Family and Gynaec clinics driven by Google Maps callers, while Derm and Aesthetic clinics skew ~65%+ toward WhatsApp. You can pick your specialty preset or adjust both sliders independently.",
  },
  {
    question: "How is missed-call and WhatsApp revenue recovery calculated?",
    answer:
      "Multiply your combined monthly enquiries (missed phone calls + WhatsApp conversations) by your booking conversion rate (typically ~25%, or 1 in 4 enquiries) and your average consultation fee. For example, 175 enquiries (70 calls + 105 WhatsApp) at 25% conversion equals 44 recovered visits — at a ₹750 fee, that is ₹33,000 in gross monthly OPD revenue (₹3.76 lakh net per year).",
  },
  {
    question: "How does Mirai's monthly cost adjust across phone calls and WhatsApp?",
    answer:
      "Mirai uses transparent usage-based pricing: ₹750/month platform + ₹6/minute of AI voice runtime on phone calls + ~₹0.15 per inbound WhatsApp conversation in AI tokens. At 70 two-minute calls (₹840) and 105 WhatsApp chats (₹16), total cost is ₹1,606/month — and adding 100 extra WhatsApp conversations adds only ~₹15.",
  },
  {
    question: "How many recovered appointments does it take to break even?",
    answer:
      "Most Indian clinics break even after recovering just 2 to 4 consultations per month. At a ₹750 consultation fee and ₹1,606 monthly cost, 3 recovered appointments cover the entire month — every additional booking is net incremental clinic profit.",
  },
  {
    question: "Do we need to change our clinic phone number or switch EMR software?",
    answer:
      "No. Patients keep calling your existing clinic number listed on Google Maps and signboards. Conditional call forwarding activates only when your desk is busy, unanswered, or closed. Mirai works seamlessly alongside Eka Care, Practo Ray, HealthPlix, hospital HMS, Excel, or a paper register.",
  },
  {
    question: "Can Mirai speak in Hindi, Telugu, and English on phone and WhatsApp?",
    answer:
      "Yes. Mirai handles phone calls, WhatsApp text messages, and WhatsApp voice notes naturally in English, Hindi, Telugu, and other Indian languages — sharing your exact timings, consultation fees, and directions.",
  },
  {
    question: "Does Mirai give medical advice or double-book doctor slots?",
    answer:
      "Never. Mirai enforces strict healthcare safety guardrails: it never diagnoses symptoms or prescribes treatment, and directs emergencies to 108. Every appointment request is sent to your reception staff to confirm in one tap before entering into your diary or EMR.",
  },
  {
    question: "What is included in the free 2-week clinic pilot?",
    answer:
      "We configure Mirai within 24 to 48 hours using your doctors, consultation hours, fees, location, and FAQs — with zero setup fees and zero IT work from your team. You test real missed-call and WhatsApp recovery for 2 weeks and cancel anytime if it does not pay for itself.",
  },
];

export const Route = createFileRoute("/roi-calculator")({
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
    scripts: buildIntegrationJsonLdScripts(ROI_FAQS, {
      pageUrl: PAGE_URL,
      pageName: "Clinic Missed-Call & WhatsApp ROI Calculator",
      description: PAGE_DESCRIPTION,
      includeCalculatorApp: true,
      breadcrumbs: [
        { name: "Home", url: "https://conversationalaistudio.online/" },
        { name: "Clinic ROI Calculator", url: PAGE_URL },
      ],
      howTo: {
        name: "How to recover missed clinic calls and WhatsApp enquiries with a 24/7 AI receptionist",
        description:
          "Turn unanswered after-hours and busy-hour clinic phone calls and WhatsApp messages into confirmed OPD appointments without changing your clinic number or EMR.",
        steps: HOW_IT_WORKS_STEPS.map((s) => ({ name: s.title, text: s.body })),
      },
    }),
  }),
  component: RoiCalculatorLandingPage,
});

function RoiCalculatorLandingPage() {
  const [roi, setRoi] = useState<RoiCalculation>(() =>
    calculateClinicRoi({
      avgConsultationFee: DEFAULT_CONSULTATION_FEE_INR,
      missedCallsPerMonth: DEFAULT_PHONE_CALLS_PER_MONTH,
      whatsappConversationsPerMonth: DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
      bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
      avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
    }),
  );

  useEffect(() => {
    trackLandingView({
      contentName: "clinic_roi_calculator",
      sourcePage: "/roi-calculator",
    });
  }, []);

  const roiSummary = formatRoiSummary(roi);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader current="roi-calculator" />

      <main className="mx-auto max-w-6xl space-y-12 px-4 pb-24 pt-5 sm:space-y-14 sm:px-6 sm:pt-7">
        {/* Balanced 2-column desktop hero; stays ultra-compact on mobile so Reels traffic hits the calculator immediately */}
        <section className="grid gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-10">
          <div className="space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.16em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Free Clinic Missed-Call &amp; WhatsApp ROI Calculator
            </p>
            <h1 className="text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              How much revenue are{" "}
              <span className="text-primary">missed calls &amp; WhatsApp chats</span> costing your
              clinic?
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Indian clinics lose 30%–40% of patient enquiries during OPD rush, after 8 PM, and on
              Sundays. Adjust your fee, missed calls, and WhatsApp volume below to see your live
              monthly recovery and usage-based AI cost.
            </p>

            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
              {[
                "Keep your existing clinic number",
                "Works with any EMR or register",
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

          {/* Live ROI Snapshot card on desktop — eliminates blank right-side space above the fold */}
          <aside
            aria-label="Live clinic ROI snapshot"
            className="hidden rounded-2xl border border-primary/25 bg-card p-5 shadow-sm lg:block"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                Live Clinic Estimate
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                {roi.roiMultiple}× return
              </span>
            </div>

            <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-foreground">
              {formatInr(roi.netMonthlyProfit)}
              <span className="ml-1.5 text-sm font-normal text-muted-foreground">/ mo net</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatInr(roi.annualNetProfit)}/year upside · breaks even in{" "}
              <strong className="font-medium text-foreground">{roi.breakevenVisits} visits</strong>
            </p>

            <div className="mt-4 space-y-2 rounded-xl border border-border/80 bg-background/70 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Typical monthly mix</span>
                <span className="font-mono font-semibold text-foreground">
                  {roi.totalConversationsPerMonth} enquiries
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div className="bg-primary" style={{ width: `${roi.phoneSharePct}%` }} />
                <div className="bg-emerald-500" style={{ width: `${roi.whatsappSharePct}%` }} />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>
                  Phone: {roi.missedCallsPerMonth} ({roi.phoneSharePct}%)
                </span>
                <span>
                  WhatsApp: {roi.whatsappConversationsPerMonth} ({roi.whatsappSharePct}%)
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/70 pt-3.5">
              <div>
                <p className="text-[11px] text-muted-foreground">Est. Mirai cost</p>
                <p className="font-mono text-base font-semibold text-primary">
                  {formatInr(roi.monthlyTechCost)} / mo
                </p>
              </div>
              <Button asChild size="sm" className="min-h-10">
                <a href="#pilot-request">
                  Start Free Pilot
                  <ArrowRight className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </aside>
        </section>

        {/* Primary interactive calculator — above/near the fold on both mobile & desktop */}
        <div id="calculator" className="-mt-4 scroll-mt-20 space-y-4">
          <InteractiveRoiCalculator
            sourcePage="/roi-calculator"
            eyebrow="Live INR Revenue & Cost Calculator"
            heading="Estimate your clinic's monthly recovery & AI cost"
            subtitle="Pick your specialty or move any slider — both recovered revenue and usage-based monthly Mirai cost recalculate automatically."
            onCalculationChange={setRoi}
          />

          {/* Personalized conversion strip directly beneath calculator results */}
          <div className="flex flex-col gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground sm:text-base">
                Your clinic could recover{" "}
                <span className="font-mono text-primary">{formatInr(roi.netMonthlyProfit)}/mo</span>{" "}
                net profit ({formatInr(roi.annualNetProfit)}/yr) for ~
                <span className="font-mono">{formatInr(roi.monthlyTechCost)}/mo</span>.
              </p>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Test Mirai live on your own clinic number for 2 weeks free — zero setup fee, zero
                EMR changes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 sm:shrink-0">
              <Button asChild size="lg" className="min-h-11 flex-1 sm:flex-initial">
                <a href="#pilot-request">
                  Start Free 2-Week Pilot
                  <ArrowRight className="h-4 w-4" />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="min-h-11 flex-1 sm:flex-initial">
                <a
                  href={PHONE_ASSISTANT_URL}
                  onClick={() =>
                    trackDemoInteraction({ channel: "phone", sourcePage: "/roi-calculator#calc" })
                  }
                >
                  <PhoneCall className="h-4 w-4" />
                  Hear Live Call
                </a>
              </Button>
            </div>
          </div>
        </div>

        {/* Instant live demo strip — crucial for skeptical Instagram Reels & Facebook scrollers */}
        <section
          aria-labelledby="instant-proof-heading"
          className="grid gap-5 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center"
        >
          <div className="space-y-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Test Mirai in 30 seconds
            </p>
            <h2
              id="instant-proof-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Hear how Mirai answers an after-hours patient call right now
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Don&apos;t take our word for it. Call our live clinic demo line or send{" "}
              <strong className="font-medium text-foreground">&ldquo;TRY AURA&rdquo;</strong> on
              WhatsApp and pretend you&apos;re a patient calling at 9:30 PM for tomorrow&apos;s
              appointment.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="min-h-11">
                <a
                  href={PHONE_ASSISTANT_URL}
                  onClick={() =>
                    trackDemoInteraction({ channel: "phone", sourcePage: "/roi-calculator#proof" })
                  }
                >
                  <PhoneCall className="h-4 w-4" />
                  Call {PHONE_ASSISTANT_DISPLAY}
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="min-h-11">
                <a
                  href={WHATSAPP_ASSISTANT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackDemoInteraction({
                      channel: "whatsapp",
                      sourcePage: "/roi-calculator#proof",
                    })
                  }
                >
                  <MessageCircle className="h-4 w-4" />
                  Try on WhatsApp (&ldquo;TRY AURA&rdquo;)
                </a>
              </Button>
            </div>
          </div>

          {/* Mini 9:30 PM sample call visual */}
          <div className="rounded-xl border border-border bg-background/80 p-4 text-sm">
            <div className="flex items-center justify-between border-b border-border/70 pb-2.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Moon className="h-3.5 w-3.5 text-primary" />
                9:34 PM · Clinic Closed · Call Forwarded
              </span>
              <span className="font-mono text-primary">Answered in 1s</span>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed sm:text-sm">
              <div className="rounded-lg bg-secondary/70 px-3 py-2 text-foreground">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Patient
                </span>
                <p>Hi, is Dr. Rao available tomorrow evening? What is the consultation fee?</p>
              </div>
              <div className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-foreground">
                <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
                  Mirai AI Receptionist
                </span>
                <p>
                  Yes — Dr. Rao consults tomorrow from 5 PM to 8 PM. Consultation fee is ₹750. May I
                  note your name and preferred time so our front desk confirms your slot?
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
                <CalendarCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Request captured for reception · 1-tap morning confirmation · No double booking
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* How it works — 3 steps */}
        <section aria-labelledby="how-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Zero disruption to your staff
            </p>
            <h2 id="how-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              From missed call to confirmed appointment in three steps
            </h2>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map(({ icon: Icon, title, body }, index) => (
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

        {/* Cost comparison table — high-impact for Meta Ads buyers + Google/AEO featured snippets */}
        <section aria-labelledby="comparison-heading" className="space-y-5">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Cost &amp; Coverage Comparison
            </p>
            <h2
              id="comparison-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Mirai 24/7 AI Receptionist vs. Missing Calls vs. Hiring Extra Staff
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Keep your existing front-desk team focused on patients inside the clinic while Mirai
              catches every busy-hour, evening, and Sunday enquiry at a fraction of an extra shift.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th scope="col" className="px-4 py-3.5 font-semibold text-foreground">
                    Factor
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold text-muted-foreground">
                    Missing Calls Today
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold text-muted-foreground">
                    Extra Reception Shift
                  </th>
                  <th scope="col" className="bg-primary/5 px-4 py-3.5 font-semibold text-primary">
                    Mirai 24/7 AI Front Desk
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.metric}>
                    <th scope="row" className="px-4 py-3.5 font-medium text-foreground">
                      {row.metric}
                    </th>
                    <td className="px-4 py-3.5 text-muted-foreground">{row.missedCalls}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">{row.extraStaff}</td>
                    <td className="bg-primary/5 px-4 py-3.5 font-medium text-foreground">
                      {row.mirai}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* AEO Answer-First Methodology Summary — structured for Google AI Overviews, ChatGPT & Perplexity */}
        <section
          aria-labelledby="methodology-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8"
        >
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              ROI Methodology &amp; Pricing Formula
            </p>
            <h2
              id="methodology-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              How the Clinic Missed-Call ROI Calculator works
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Based on 2026 Indian clinic enquiry data, blended outpatient practices receive around
              150 to 250 overflow and after-hours enquiries per month — averaging{" "}
              <strong className="text-foreground">40% phone calls (70/mo)</strong> and{" "}
              <strong className="text-foreground">60% WhatsApp chats &amp; voice notes (105/mo)</strong>{" "}
              (with higher call share in General/Gynaec via Google Maps and 65%+ WhatsApp in
              Derm/Aesthetic). This calculator models both your recovered OPD fees and exact
              per-channel costs:
            </p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-background/70 p-4">
              <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                <PhoneMissed className="h-4 w-4" />
                1. Gross Revenue Recovered
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                <strong className="text-foreground">
                  (Phone Calls + WhatsApp Chats) × Conversion % × Fee
                </strong>
                . At 175 enquiries (70 calls + 105 WhatsApp), 25% conversion (44 visits), and ₹750
                fee, gross monthly recovery is{" "}
                <strong className="font-mono text-foreground">₹33,000</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/70 p-4">
              <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                <ShieldCheck className="h-4 w-4" />
                2. Dynamic Monthly AI Cost
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                <strong className="text-foreground">
                  ₹750 Platform + (Calls × Mins × ₹6/min) + (WhatsApp × ₹0.15)
                </strong>
                . At 70 two-minute calls (₹840) and 105 WhatsApp chats (₹16), estimated monthly cost
                is <strong className="font-mono text-foreground">₹1,606</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/70 p-4">
              <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                <UserCheck className="h-4 w-4" />
                3. Break-Even &amp; Net Profit
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                <strong className="text-foreground">
                  Break-even = ⌈Monthly Cost ÷ Consultation Fee⌉
                </strong>
                . Most clinics pay off the full monthly cost within their first 2 to 4 recovered
                appointments.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
            <p className="flex items-center gap-2 text-muted-foreground">
              <Plug className="h-4 w-4 shrink-0 text-primary" />
              Already using Eka Care, Practo Ray, or HealthPlix? Mirai runs alongside your EMR with
              zero migration.
            </p>
            <Link
              to="/integrations"
              className="inline-flex min-h-10 items-center gap-1.5 font-medium text-primary hover:underline"
            >
              Explore EMR integrations
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Omnichannel live touchpoints */}
        <OmnichannelGrid sourcePage="/roi-calculator" />

        {/* AEO FAQ Accordion */}
        <AeoFaqAccordion
          heading="Frequently asked questions"
          subtitle="Clear answers on the 40/60 phone vs. WhatsApp split, specialty benchmarks, usage-based pricing, EMR coexistence, and the free 2-week pilot."
          items={ROI_FAQS}
        />

        {/* Pilot request form pre-contextualized with the visitor's live ROI calculation */}
        <ContactRequestForm
          defaultSoftware="None"
          sourcePage="/roi-calculator"
          heading="Lock in your free 2-week clinic pilot"
          subtitle="Enter your clinic details below. We set up Mirai with your doctors, consultation timings, fees, and directions in 24–48 hours — works with or without an EMR."
          roiSummary={roiSummary}
          estimatedValueInr={roi.monthlyTechCost}
          roiBannerText={`Based on your calculator inputs (${formatInr(roi.avgConsultationFee)} fee · ${roi.missedCallsPerMonth} phone calls + ${roi.whatsappConversationsPerMonth} WhatsApp chats/mo): estimated ${formatInr(roi.netMonthlyProfit)}/mo net recovery at ~${formatInr(roi.monthlyTechCost)}/mo Mirai cost (${roi.breakevenVisits} ${roi.breakevenVisits === 1 ? "visit" : "visits"} to break even).`}
          submitLabel="Start My Free 2-Week Pilot"
        />
      </main>

      <PublicSiteFooter />
    </div>
  );
}
