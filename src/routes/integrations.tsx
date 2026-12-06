import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Database,
  Headphones,
  Layers,
  MessageCircle,
  PhoneCall,
  Plug,
  ShieldCheck,
  Stethoscope,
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
const PAGE_TITLE = "Clinic Software Integrations & Coexistence | Mirai 24/7 AI Assistant";
const PAGE_DESCRIPTION =
  "Discover how Mirai works alongside Eka Care, Practo Ray & HealthPlix to answer after-hours clinic calls and recover missed patient bookings 24/7.";

const INTEGRATION_CARDS = [
  {
    to: "/eka-care" as const,
    name: "Eka Care",
    badge: "ABDM & EMR Friendly",
    summary:
      "Keep Eka Care for ABHA records, prescriptions, and billing. Add Mirai as your 24/7 voice receptionist to capture missed after-hours and busy-line calls.",
    cta: "Read Eka Care coexistence guide",
  },
  {
    to: "/practo-ray" as const,
    name: "Practo Ray",
    badge: "Modern IVR Upgrade",
    summary:
      "Keep Practo Ray for your appointment diary while replacing rigid 'Press 1, Press 2' IVR menus with natural two-way conversational voice AI.",
    cta: "Read Practo Ray coexistence guide",
  },
  {
    to: "/healthplix" as const,
    name: "HealthPlix",
    badge: "Doctor Chamber + Front Desk",
    summary:
      "HealthPlix assists doctors inside the consultation chamber. Mirai runs outside at the front desk, answering calls and WhatsApp inquiries 24/7.",
    cta: "Read HealthPlix coexistence guide",
  },
] as const;

const HUB_FAQS: readonly AeoFaqItem[] = [
  {
    question: "Does Mirai replace our existing clinic EMR or practice management software?",
    answer:
      "No. Mirai is a System of Engagement that runs alongside Eka Care, Practo Ray, HealthPlix, or your existing clinic diary. Your EMR remains the single source of truth for medical records, billing, and ABDM/ABHA compliance.",
  },
  {
    question: "Do we need to change our clinic phone number or migrate patient data?",
    answer:
      "No data migration and no phone number change are required. You keep your existing clinic phone number and use conditional call forwarding (busy, unanswered, or after-hours) so Mirai answers only when your front desk cannot.",
  },
  {
    question: "How does our reception staff add bookings captured by Mirai into our EMR?",
    answer:
      "Every appointment request captured via phone, WhatsApp, web, or AI assistants appears instantly in your lightweight staff portal with patient name, phone number, preferred doctor, and slot. Your receptionist reviews and confirms it in one tap, then logs it into your EMR in under 30 seconds.",
  },
  {
    question: "How quickly can a clinic go live with a 2-week pilot?",
    answer:
      "Most clinics go live within 24 to 48 hours. We configure Mirai using your approved consultation hours, doctor roster, fees, directions, and FAQs with zero IT work from your team.",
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

function IntegrationsHubPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader current="integrations" />
      <main className="mx-auto max-w-6xl space-y-16 px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        {/* Hero */}
        <section className="space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 font-mono text-xs font-medium uppercase tracking-[0.16em] text-primary">
            <Layers className="h-3.5 w-3.5" />
            The Coexistence Playbook
          </p>
          <h1 className="max-w-4xl text-3xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Keep Your Existing Clinic Software. Add a 24/7 Voice &amp; After-Hours Front Desk.
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Mirai does not replace your EMR. We handle the 30%–40% of patient inquiries missed after
            8 PM, on Sundays, and during OPD rushes—feeding booked patients straight to your team
            through our{" "}
            <Link
              to="/"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
            >
              conversational doctor appointment booking
            </Link>{" "}
            platform.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild size="lg" className="min-h-11">
              <a href="#pilot-request">Request Free 2-Week Pilot</a>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={PHONE_ASSISTANT_URL}
                onClick={() =>
                  trackDemoInteraction({ channel: "phone", sourcePage: "/integrations" })
                }
              >
                <PhoneCall className="h-4 w-4" />
                Call Live Demo ({PHONE_ASSISTANT_DISPLAY})
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="min-h-11">
              <a
                href={WHATSAPP_ASSISTANT_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackDemoInteraction({ channel: "whatsapp", sourcePage: "/integrations" })
                }
              >
                <MessageCircle className="h-4 w-4" />
                Try WhatsApp (&ldquo;TRY AURA&rdquo;)
              </a>
            </Button>
          </div>
        </section>

        {/* System of Engagement vs System of Record */}
        <section aria-labelledby="architecture-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Core Coexistence Architecture
            </p>
            <h2
              id="architecture-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              System of Engagement vs. System of Record
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Modern clinics separate clinical documentation from 24/7 patient communication—zero
              disruption for doctors, zero missed patients at the front desk.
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
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Your existing software (Eka Care, Practo Ray, HealthPlix, or custom HMS) stays 100%
                untouched for clinical workflows and compliance:
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Digital prescriptions, lab orders, and clinical case sheets</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Patient billing, invoices, and ABDM / ABHA health records</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>In-clinic OPD queue management and confirmed doctor diary</span>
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
                    Outside &amp; after hours
                  </p>
                  <h3 className="text-lg font-semibold">System of Engagement (Mirai)</h3>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Mirai sits in front of missed calls and off-hours messages—capturing patients who
                would otherwise dial the next clinic on Google:
              </p>
              <ul className="mt-4 space-y-2 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Instant 24/7 phone call answering on your existing clinic number</span>
                </li>
                <li className="flex items-start gap-2">
                  <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>Two-way WhatsApp text chats, voice notes, and website chat widget</span>
                </li>
                <li className="flex items-start gap-2">
                  <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    After-hours inquiry handling &amp; structured slot capture for staff
                    confirmation
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Supported Integrations Grid */}
        <section aria-labelledby="supported-integrations-heading" className="space-y-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
              Supported Clinic Software
            </p>
            <h2
              id="supported-integrations-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Choose your clinic&apos;s coexistence playbook
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Explore step-by-step guides tailored to India&apos;s most widely used clinic EMRs and
              practice management platforms.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {INTEGRATION_CARDS.map((card) => (
              <article
                key={card.to}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition-colors hover:border-primary/50"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-lg font-semibold">
                      <Plug className="h-4 w-4 text-primary" />
                      Mirai + {card.name}
                    </h3>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                      {card.badge}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {card.summary}
                  </p>
                </div>
                <Link
                  to={card.to}
                  className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  {card.cta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}

            {/* Custom / Standalone Card */}
            <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-dashed border-border bg-card/70 p-6 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Webhook className="h-4 w-4 text-primary" />
                    Custom EMR / Standalone Portal
                  </h3>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                    Webhooks &amp; Mobile Portal
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Using Excel, a physical appointment register, or an in-house hospital HMS? Run
                  Mirai directly with our zero-install mobile staff portal—or connect custom
                  webhooks to push structured appointment requests into your own backend.
                </p>
              </div>
              <a
                href="#pilot-request"
                className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Request custom setup &amp; pilot
                <ArrowRight className="h-4 w-4" />
              </a>
            </article>
          </div>
        </section>

        <OmnichannelGrid />

        <InteractiveRoiCalculator />

        <AeoFaqAccordion
          heading="Clinic integration & coexistence FAQs"
          subtitle="Clear answers on how Mirai works alongside existing Indian clinic EMR platforms."
          items={HUB_FAQS}
        />

        <ContactRequestForm defaultSoftware="Eka Care" sourcePage="/integrations" />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
