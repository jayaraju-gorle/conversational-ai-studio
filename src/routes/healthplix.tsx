import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Headphones,
  MessageCircle,
  PhoneCall,
  Rocket,
  Stethoscope,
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

const PAGE_URL = "https://conversationalaistudio.online/healthplix";
const PAGE_TITLE = "Mirai + HealthPlix Coexistence | Front-Desk Phone AI for HealthPlix Clinics";
const PAGE_DESCRIPTION =
  "HealthPlix assists doctors inside the consultation chamber. Mirai assists the front desk outside by answering patient phone calls and WhatsApp 24/7.";

const HEALTHPLIX_FAQS: readonly AeoFaqItem[] = [
  {
    question: "How do HealthPlix and Mirai complement each other in a clinic?",
    answer:
      "HealthPlix is built to assist doctors inside the consultation chamber with AI-assisted EMR and rapid digital prescriptions. Mirai works outside the chamber at your front desk—answering inbound phone calls, WhatsApp messages, and after-hours appointment inquiries 24/7.",
  },
  {
    question: "Do doctors need to change anything about how they use HealthPlix?",
    answer:
      "Nothing changes for your doctors. HealthPlix stays 100% intact for clinical documentation, e-prescriptions, and follow-up histories while Mirai shields your front desk from missed calls and overflow traffic.",
  },
  {
    question: "Can Mirai handle multiple specialists and different consultation timings?",
    answer:
      "Yes. Mirai is configured with each doctor's exact specialty, consulting days, morning/evening slots, and consultation fees so callers get accurate answers for multi-doctor HealthPlix clinics.",
  },
  {
    question: "What happens if a caller asks for clinical or prescription advice?",
    answer:
      "Mirai strictly handles clinic logistics and appointment requests. Any symptom questions, dosage queries, or clinical advice are politely deferred to the consulting doctor, and urgent medical emergencies are directed to call 108 immediately.",
  },
];

export const Route = createFileRoute("/healthplix")({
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
    scripts: buildIntegrationJsonLdScripts(HEALTHPLIX_FAQS),
  }),
  component: HealthPlixCoexistencePage,
});

function HealthPlixCoexistencePage() {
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
            <Stethoscope className="h-3.5 w-3.5" />
            Mirai + HealthPlix · Doctor Chamber + Front Desk
          </p>
          <h1 className="max-w-4xl text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            HealthPlix in the Doctor’s Chamber. Mirai at the Front Desk.
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            HealthPlix powers your assisted EMR and digital prescriptions. Mirai answers patient
            phone inquiries and WhatsApp messages 24/7 on your existing clinic number—delivering
            always-on{" "}
            <Link
              to="/"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
            >
              conversational doctor appointment booking
            </Link>{" "}
            so no patient call goes unanswered.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild size="lg" className="min-h-11">
              <Link to="/start-pilot">
                <Rocket className="h-4 w-4" />
                Start Free 2-Week HealthPlix Pilot
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={PHONE_ASSISTANT_URL}
                onClick={() =>
                  trackDemoInteraction({ channel: "phone", sourcePage: "/healthplix" })
                }
              >
                <PhoneCall className="h-4 w-4" />
                Call Live Voice Demo ({PHONE_ASSISTANT_DISPLAY})
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={WHATSAPP_ASSISTANT_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackDemoInteraction({ channel: "whatsapp", sourcePage: "/healthplix" })
                }
              >
                <MessageCircle className="h-4 w-4" />
                Try WhatsApp Demo
              </a>
            </Button>
          </div>
        </section>

        {/* Clear Division of Responsibility */}
        <section aria-labelledby="division-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Clear Division of Responsibility
            </p>
            <h2 id="division-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Doctors focus 100% on care. Mirai protects your front-line revenue.
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Two specialized systems working in complete harmony—zero overlap, zero EMR migration,
              and complete front-desk visibility.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <ClipboardCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Inside the consultation chamber
                  </p>
                  <h3 className="text-lg font-semibold">HealthPlix Assisted EMR</h3>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Rapid digital prescriptions and specialty-specific clinical templates</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    Longitudinal patient vitals, lab reports, and clinical decision support
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Uninterrupted doctor productivity during busy OPD sessions</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-primary/35 bg-primary/5 p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Headphones className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
                    Outside at the front desk · 24/7
                  </p>
                  <h3 className="text-lg font-semibold">
                    Mirai Front-Desk Phone &amp; WhatsApp AI
                  </h3>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Picks up overflow OPD calls, after-8 PM inquiries, and Sunday calls</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    Shares multi-doctor timings, consultation fees, and directions accurately
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    Queues structured appointment requests for front-desk staff confirmation
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <OmnichannelGrid
          sourcePage="/healthplix"
          heading="Every channel covered outside your HealthPlix chamber"
        />

        <InteractiveRoiCalculator
          sourcePage="/healthplix"
          heading="Calculate monthly revenue protected for your HealthPlix clinic"
        />

        <AeoFaqAccordion heading="HealthPlix + Mirai coexistence FAQs" items={HEALTHPLIX_FAQS} />

        <ContactRequestForm
          defaultSoftware="HealthPlix"
          sourcePage="/healthplix"
          heading="Add a 24/7 AI front desk alongside HealthPlix"
          subtitle="Keep HealthPlix in the consultation chamber while Mirai captures missed phone calls and WhatsApp bookings around the clock."
        />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
