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
import { InteractiveRoiCalculator } from "@/components/integrations/InteractiveRoiCalculator";
import { OmnichannelGrid } from "@/components/integrations/OmnichannelGrid";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";
import { trackDemoInteraction } from "@/lib/analytics";

const PAGE_URL = "https://conversationalaistudio.online/integrations";
const PAGE_TITLE = "Turn Missed Clinic Calls into Booked Appointments 24/7 | Mirai";
const PAGE_DESCRIPTION =
  "Mirai answers missed clinic calls & WhatsApp messages 24/7 and captures appointment requests. Works with your existing EMR or register. Calculate your ROI.";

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
    question: "How does Mirai help my clinic get more appointments?",
    answer:
      "Mirai answers calls and WhatsApp messages your team misses — during OPD rushes, after closing, and on Sundays. It shares your timings and fees, collects the patient's name, phone, and preferred slot, and sends the request to your reception to confirm. Patients who would have called another clinic become booked appointments.",
  },
  {
    question: "How quickly does Mirai pay for itself?",
    answer:
      "At roughly ₹1,605 per month, recovering just two or three consultations typically covers the full monthly cost. Use the calculator above with your own consultation fee to estimate your clinic's monthly recovery.",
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
    scripts: buildIntegrationJsonLdScripts(HUB_FAQS),
  }),
  component: IntegrationsHubPage,
});

function DemoButtons({ sourceSuffix }: { sourceSuffix: string }) {
  const sourcePage = `/integrations${sourceSuffix}`;
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild size="lg" className="min-h-11">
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
      <Button asChild size="lg" variant="ghost" className="min-h-11">
        <a href="#pilot-request">
          Request 2-week pilot
          <ArrowRight className="h-4 w-4" />
        </a>
      </Button>
    </div>
  );
}

function IntegrationsHubPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader current="integrations" />
      <main className="mx-auto max-w-6xl space-y-16 px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {/* Hero — value first, compact so the ROI calculator sits above the fold */}
        <section className="space-y-6">
          <div className="space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.16em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              24/7 AI front desk for clinics
            </p>
            <h1 className="max-w-4xl text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
              Turn missed clinic calls into{" "}
              <span className="text-primary">booked appointments</span> — 24/7.
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Clinics miss 30%–40% of patient calls during OPD rushes, after 8 PM, and on Sundays.
              Mirai answers every one of them on phone and WhatsApp, captures the appointment
              request, and sends it to your staff to confirm.
            </p>
          </div>

          <DemoButtons sourceSuffix="#hero" />

          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {[
              "Same clinic number",
              "Works with any EMR or register",
              "Live in 24–48 hours",
              "Free 2-week pilot",
            ].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        {/* ROI calculator — primary value proof */}
        <div id="roi-calculator" className="-mt-6 scroll-mt-20">
          <InteractiveRoiCalculator
            eyebrow="Missed-call revenue calculator"
            heading="How much revenue are missed calls costing your clinic?"
            subtitle="Set your average consultation fee and how many missed calls Mirai could turn into appointments each month."
          />
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <p className="flex-1 text-sm text-foreground">
              Want to see these numbers for your own clinic? We set Mirai up with your doctors,
              timings, and fees — free for 2 weeks.
            </p>
            <Button asChild className="min-h-10">
              <a href="#pilot-request">
                Start free pilot
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
          </div>
        </div>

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
        <OmnichannelGrid />

        {/* Works with what you already use */}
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
        </section>

        {/* Coexistence playbook — for visitors evaluating against their current EMR */}
        <section aria-labelledby="architecture-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-primary">
              <Layers className="h-3.5 w-3.5" />
              Already using an EMR? The coexistence playbook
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

        <AeoFaqAccordion
          heading="Frequently asked questions"
          subtitle="How Mirai recovers missed calls, pays for itself, and fits alongside your existing setup."
          items={HUB_FAQS}
        />

        <ContactRequestForm
          defaultSoftware="None"
          sourcePage="/integrations"
          heading="Start recovering missed calls — free for 2 weeks"
          subtitle="Share your clinic details. We configure Mirai with your timings, doctors, and fees — usually within 24 to 48 hours. Works with or without existing clinic software."
        />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
