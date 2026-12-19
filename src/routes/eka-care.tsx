import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  MessageCircle,
  PhoneCall,
  PhoneForwarded,
  Rocket,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import {
  AeoFaqAccordion,
  buildIntegrationJsonLdScripts,
  type AeoFaqItem,
} from "@/components/integrations/AeoFaqAccordion";
import { ContactRequestForm } from "@/components/integrations/ContactRequestForm";
import { InteractiveRoiCalculator } from "@/components/integrations/InteractiveRoiCalculator";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";
import { trackDemoInteraction } from "@/lib/analytics";

const PAGE_URL = "https://conversationalaistudio.online/eka-care";
const PAGE_TITLE =
  "Mirai + Eka Care Coexistence Guide | 24/7 Voice Front Desk for Eka Care Clinics";
const PAGE_DESCRIPTION =
  "Supercharge Eka Care with a 24/7 AI voice receptionist. Answer after-hours patient calls on your existing clinic number without changing ABDM or EMR.";

const COMPARISON_ROWS = [
  {
    dimension: "Core Function",
    ekaCare: "Clinical System of Record — prescriptions, ABDM/ABHA records, billing, in-clinic EMR",
    mirai: "24/7 System of Engagement — answers patient calls & WhatsApp outside the clinic",
  },
  {
    dimension: "Channel Focus",
    ekaCare: "Doctor workstation, patient health locker & in-clinic OPD workflows",
    mirai: "Inbound clinic phone calls, WhatsApp text/voice notes, website chat & AI discovery",
  },
  {
    dimension: "Setup Friction",
    ekaCare: "Already running smoothly in your clinic — zero changes required",
    mirai: "Zero software change — turn on conditional call forwarding in under 2 minutes",
  },
  {
    dimension: "Phone Inbound Voice",
    ekaCare: "Relies on clinic reception answering calls manually during working hours",
    mirai: "Answers every busy, unanswered, Sunday, and after-hours call in natural voice",
  },
  {
    dimension: "Staff Control",
    ekaCare: "Reception manages confirmed queue and patient records inside Eka Care",
    mirai: "1-tap front-desk approval on mobile portal before adding confirmed slots to Eka Care",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: PhoneForwarded,
    title: "Patient calls at 9:30 PM or on Sunday",
    description:
      "They dial your existing clinic phone number. Because the desk is closed or busy, conditional call forwarding routes the ring seamlessly to Mirai.",
  },
  {
    step: "02",
    icon: PhoneCall,
    title: "Mirai answers in natural voice & captures details",
    description:
      "Mirai shares your approved doctor timings, consultation fees, and directions, then collects the patient's name, phone number, preferred doctor, and time slot.",
  },
  {
    step: "03",
    icon: Smartphone,
    title: "Front desk approves & logs into Eka Care in 30 seconds",
    description:
      "Your receptionist sees the structured request in the mobile staff portal, confirms the slot with one tap, and adds the patient directly to Eka Care.",
  },
] as const;

const EKA_FAQS: readonly AeoFaqItem[] = [
  {
    question: "Will adding Mirai interfere with our Eka Care ABDM or ABHA patient records?",
    answer:
      "Not at all. Mirai never modifies your Eka Care database, ABHA linkages, or prescriptions. It operates purely at the front-desk communication layer, capturing missed phone and WhatsApp appointment requests for your staff to confirm.",
  },
  {
    question: "Do our doctors or clinic staff have to learn a complicated new EMR?",
    answer:
      "No. Your doctors continue using Eka Care exactly as they do today. Your reception team simply checks a clean mobile portal for incoming after-hours requests and confirms slots before entering them into Eka Care.",
  },
  {
    question: "How does conditional call forwarding work with our existing clinic number?",
    answer:
      "Using standard telecom forwarding (when busy, unanswered after 4 rings, or switched off after clinic hours), patients keep calling the exact same clinic number listed on Google Maps and signboards. When your front desk is free, they answer as usual; when busy or closed, Mirai picks up.",
  },
  {
    question: "Can Mirai handle medical questions or symptom advice for Eka Care patients?",
    answer:
      "No. Mirai enforces strict healthcare safety guardrails—she only shares clinic-approved logistics (hours, doctors, consultation fees, location, and preparation notes), defers medical advice to your doctors, and directs urgent emergencies to 108.",
  },
];

export const Route = createFileRoute("/eka-care")({
  staticData: { sitemap: true, sitemapPriority: 0.8 },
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
    scripts: buildIntegrationJsonLdScripts(EKA_FAQS),
  }),
  component: EkaCareCoexistencePage,
});

function EkaCareCoexistencePage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicSiteHeader current="integrations" />
      <main className="mx-auto max-w-6xl space-y-16 px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb">
          <Link
            to="/integrations"
            className="inline-flex min-h-10 items-center text-sm font-medium text-muted-foreground hover:text-primary"
          >
            ← Back to Integrations Hub
          </Link>
        </nav>

        {/* Hero */}
        <section className="space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.16em] text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            Mirai + Eka Care · ABDM &amp; EMR Friendly
          </p>
          <h1 className="max-w-4xl text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Already on Eka Care? Supercharge It with a 24/7 Voice Front Desk.
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Eka Care manages your prescriptions, billing, and ABHA records. Mirai picks up the
            30%–40% of calls when your clinic is closed or lines are busy—powering 24/7{" "}
            <Link
              to="/"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
            >
              conversational doctor appointment booking
            </Link>{" "}
            without touching your clinical workflow.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild size="lg" className="min-h-11">
              <Link to="/start-pilot">
                <Rocket className="h-4 w-4" />
                Start Free 2-Week Eka Care Pilot
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={PHONE_ASSISTANT_URL}
                onClick={() => trackDemoInteraction({ channel: "phone", sourcePage: "/eka-care" })}
              >
                <PhoneCall className="h-4 w-4" />
                Hear Live Voice Demo ({PHONE_ASSISTANT_DISPLAY})
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={WHATSAPP_ASSISTANT_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackDemoInteraction({ channel: "whatsapp", sourcePage: "/eka-care" })
                }
              >
                <MessageCircle className="h-4 w-4" />
                Try WhatsApp Demo
              </a>
            </Button>
          </div>
        </section>

        {/* Comparison Table */}
        <section aria-labelledby="eka-comparison-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Zero Overlap · Complete Coverage
            </p>
            <h2
              id="eka-comparison-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Eka Care inside the clinic. Mirai outside the clinic.
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Keep your trusted clinical system of record while adding an always-on voice
              receptionist that recovers missed calls every evening and weekend.
            </p>
          </div>

          {/* Mobile stacked cards */}
          <div className="space-y-3 md:hidden">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.dimension}
                className="space-y-2.5 rounded-xl border border-border bg-card p-4 text-sm"
              >
                <h3 className="font-semibold text-foreground">{row.dimension}</h3>
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Eka Care:</strong> {row.ekaCare}
                </p>
                <p className="flex items-start gap-1.5 rounded-lg bg-primary/10 p-2.5 text-xs text-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="text-primary">Mirai:</strong> {row.mirai}
                  </span>
                </p>
              </div>
            ))}
          </div>

          {/* Desktop comparison table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Comparison of Eka Care and Mirai roles in a modern clinic
              </caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="p-4 font-medium text-muted-foreground">
                    Capability
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Eka Care (System of Record)
                  </th>
                  <th scope="col" className="bg-primary/5 p-4 font-medium text-primary">
                    Mirai (24/7 Voice Front Desk)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.dimension}>
                    <th scope="row" className="p-4 font-medium text-foreground">
                      {row.dimension}
                    </th>
                    <td className="p-4 text-muted-foreground">{row.ekaCare}</td>
                    <td className="bg-primary/5 p-4 text-foreground">
                      <span className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {row.mirai}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section aria-labelledby="eka-workflow-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              How Coexistence Works
            </p>
            <h2
              id="eka-workflow-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              From missed after-hours call to confirmed Eka Care slot in 3 steps
            </h2>
          </div>

          <ol className="grid gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map(({ step, icon: Icon, title, description }) => (
              <li
                key={step}
                className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-primary">Step {step}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </section>

        <InteractiveRoiCalculator
          sourcePage="/eka-care"
          heading="Calculate monthly revenue protected for your Eka Care clinic"
        />

        <AeoFaqAccordion heading="Eka Care + Mirai coexistence FAQs" items={EKA_FAQS} />

        <ContactRequestForm
          defaultSoftware="Eka Care"
          sourcePage="/eka-care"
          heading="Run a free 2-week voice pilot alongside Eka Care"
          subtitle="Keep your Eka Care EMR and existing clinic number untouched. Start recovering after-hours calls in 24 to 48 hours."
        />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
