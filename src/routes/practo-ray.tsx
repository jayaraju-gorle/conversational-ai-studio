import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  MessageCircle,
  PhoneCall,
  PhoneOff,
  Rocket,
  Sparkles,
  X,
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

const PAGE_URL = "https://conversationalaistudio.online/practo-ray";
const PAGE_TITLE = "Mirai + Practo Ray Coexistence | Upgrade Rigid IVR to Conversational Voice AI";
const PAGE_DESCRIPTION =
  "Upgrade legacy Practo Ray keypad menus to natural two-way conversational voice AI. Capture after-hours phone bookings and stop losing patients to competitors.";

const IVR_COMPARISON = [
  {
    aspect: "Patient experience",
    legacyIvr: "Rigid 'Press 1 for appointments, Press 2 for timings' keypad menus",
    miraiAi: "Natural two-way spoken conversation—patients ask directly in their own words",
  },
  {
    aspect: "When patients call sick or stressed",
    legacyIvr: "High drop-off: callers hang up and book another clinic on Google or Practo",
    miraiAi: "Instant empathetic voice response with zero wait times and zero busy tones",
  },
  {
    aspect: "After-hours & Sunday coverage",
    legacyIvr: "Plays a static voicemail or disconnected message; patient inquiry is lost",
    miraiAi: "Answers timings, consultation fees, and captures the full booking request 24/7",
  },
  {
    aspect: "Concurrent rush-hour calls",
    legacyIvr: "Callers wait on hold or hit busy signals while front desk handles walk-ins",
    miraiAi: "Handles concurrent calls simultaneously with zero busy rings",
  },
  {
    aspect: "Practo Ray calendar compatibility",
    legacyIvr: "Separate IVR logs often lack structured doctor preference or reason for visit",
    miraiAi: "Delivers clean name, phone, doctor & preferred slot for 1-tap Practo Ray entry",
  },
] as const;

const PRACTO_FAQS: readonly AeoFaqItem[] = [
  {
    question:
      "Can we keep using Practo Ray for scheduling while upgrading our phone line to Mirai?",
    answer:
      "Yes. You continue using Practo Ray for your appointment calendar, billing, and clinic profile. Mirai simply replaces robotic keypad IVR menus and unanswered rings with a natural 24/7 AI voice receptionist.",
  },
  {
    question: "Why do patients drop off on traditional IVR keypad trees?",
    answer:
      "Patients calling about a fever, dental pain, or pediatric visit want quick answers—not a 45-second menu telling them to press 1 or 2. When a keypad tree fails or goes unanswered after hours, they immediately tap the next clinic listing on Google or Practo.",
  },
  {
    question: "Does Mirai answer WhatsApp messages as well as phone calls?",
    answer:
      "Yes. Alongside natural inbound voice calls on your existing clinic number, Mirai also handles WhatsApp text and audio voice notes plus a website chat widget—keeping every inquiry in one simple staff portal.",
  },
  {
    question: "Will Mirai ever double-book a slot in our Practo Ray calendar?",
    answer:
      "Never. Mirai captures structured appointment requests and clearly tells patients that your clinic team will confirm the exact slot. Your front desk checks Practo Ray and approves the visit, keeping 100% control over your doctor diary.",
  },
];

export const Route = createFileRoute("/practo-ray")({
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
    scripts: buildIntegrationJsonLdScripts(PRACTO_FAQS),
  }),
  component: PractoRayCoexistencePage,
});

function PractoRayCoexistencePage() {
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
            <Sparkles className="h-3.5 w-3.5" />
            Mirai + Practo Ray · Modern IVR Upgrade
          </p>
          <h1 className="max-w-4xl text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Upgrade Practo Ray to Natural 24/7 Voice AI. No More Robotic Keypad Menus.
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Keep Practo Ray for your clinic appointments. Replace rigid &ldquo;Press 1, Press
            2&rdquo; IVR menus with an AI assistant that speaks naturally, delivers 24/7{" "}
            <Link
              to="/"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
            >
              conversational doctor appointment booking
            </Link>
            , and never leaves a patient hanging.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild size="lg" className="min-h-11">
              <Link to="/start-pilot">
                <Rocket className="h-4 w-4" />
                Start My Free Pilot
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={PHONE_ASSISTANT_URL}
                onClick={() =>
                  trackDemoInteraction({ channel: "phone", sourcePage: "/practo-ray" })
                }
              >
                <PhoneCall className="h-4 w-4" />
                Test Natural Voice AI ({PHONE_ASSISTANT_DISPLAY})
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={WHATSAPP_ASSISTANT_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackDemoInteraction({ channel: "whatsapp", sourcePage: "/practo-ray" })
                }
              >
                <MessageCircle className="h-4 w-4" />
                Try WhatsApp Demo
              </a>
            </Button>
          </div>
        </section>

        {/* Key Pain Point Addressed */}
        <section
          aria-labelledby="ivr-pain-heading"
          className="grid gap-5 rounded-2xl border border-border bg-card p-6 shadow-xs md:grid-cols-2 sm:p-8"
        >
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:ring-rose-800">
              <PhoneOff className="h-3.5 w-3.5" />
              Why keypad IVRs leak patients
            </span>
            <h2 id="ivr-pain-heading" className="text-xl font-semibold sm:text-2xl">
              Sick or stressed callers hang up on keypad trees—and book a competitor
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              When a parent calls at 9 PM or a patient calls during morning rush, being forced
              through multi-level &ldquo;Press 1, Press 2&rdquo; menus or hitting a busy tone causes
              immediate frustration. Most callers hang up within seconds and search for another
              clinic on Google or Practo.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
              <AlertTriangle className="h-3.5 w-3.5" />
              The Conversational Voice AI advantage
            </span>
            <h3 className="text-lg font-semibold">
              Instant natural conversation—zero wait times, zero busy tones
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Mirai picks up on the first ring in natural, polite speech, answers doctor timings and
              consultation fees immediately, and logs every patient&apos;s preferred slot so your
              Practo Ray team starts the morning with recovered appointments ready to confirm.
            </p>
          </div>
        </section>

        {/* Side-by-side comparison: Legacy IVR vs Mirai Conversational AI */}
        <section aria-labelledby="ivr-comparison-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Side-by-Side Comparison
            </p>
            <h2
              id="ivr-comparison-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Legacy IVR vs. Mirai Conversational Voice AI
            </h2>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {IVR_COMPARISON.map((row) => (
              <div
                key={row.aspect}
                className="space-y-2.5 rounded-xl border border-border bg-card p-4 text-sm"
              >
                <h3 className="font-semibold text-foreground">{row.aspect}</h3>
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  <span>
                    <strong className="text-foreground">Legacy IVR:</strong> {row.legacyIvr}
                  </span>
                </p>
                <p className="flex items-start gap-1.5 rounded-lg bg-primary/10 p-2.5 text-xs text-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="text-primary">Mirai AI:</strong> {row.miraiAi}
                  </span>
                </p>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Comparison of legacy keypad IVR menus and Mirai conversational voice AI for Practo
                Ray clinics
              </caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="p-4 font-medium text-muted-foreground">
                    Call Experience
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Legacy Keypad IVR
                  </th>
                  <th scope="col" className="bg-primary/5 p-4 font-medium text-primary">
                    Mirai Conversational Voice AI
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {IVR_COMPARISON.map((row) => (
                  <tr key={row.aspect}>
                    <th scope="row" className="p-4 font-medium text-foreground">
                      {row.aspect}
                    </th>
                    <td className="p-4 text-muted-foreground">
                      <span className="flex items-start gap-2">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                        {row.legacyIvr}
                      </span>
                    </td>
                    <td className="bg-primary/5 p-4 text-foreground">
                      <span className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {row.miraiAi}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <InteractiveRoiCalculator
          sourcePage="/practo-ray"
          heading="See how much missed-call revenue your Practo Ray clinic recovers"
        />

        <AeoFaqAccordion heading="Practo Ray + Mirai coexistence FAQs" items={PRACTO_FAQS} />

        <ContactRequestForm
          defaultSoftware="Practo Ray"
          sourcePage="/practo-ray"
          heading="Start a free 2-week Voice AI pilot alongside Practo Ray"
          subtitle="Keep Practo Ray for your appointments while giving callers instant, natural voice answers 24/7."
        />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
