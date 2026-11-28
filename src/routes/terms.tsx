import { createFileRoute } from "@tanstack/react-router";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true, sitemapPriority: 0.3 },
  head: () => ({
    meta: [
      { title: "Terms of Service — Conversational Flows Studio" },
      {
        name: "description",
        content:
          "Terms of service for clinics and patients using Conversational Flows Studio appointment booking across web, WhatsApp, voice, and AI assistants.",
      },
    ],
    links: [{ rel: "canonical", href: "https://conversationalaistudio.online/terms" }],
  }),
  component: TermsOfServicePage,
});

function TermsOfServicePage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Legal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: November 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Service scope</h2>
            <p>
              Conversational Flows Studio provides automated clinic information lookup and
              appointment request submission for participating clinics across web chat, WhatsApp,
              phone, and supported AI assistants (including ChatGPT and Claude).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Appointment confirmation
            </h2>
            <p>
              Submitting a booking through our website or an AI assistant creates an{" "}
              <strong className="text-foreground">appointment request</strong> in the clinic&apos;s
              staff portal. The participating clinic&apos;s team is responsible for confirming final
              slot availability, consultation fees, and treatment details directly with the patient.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. No medical advice</h2>
            <p>
              Our AI assistants only share clinic schedules, fees, directions, and general FAQs
              provided by the clinic. They do not provide medical diagnoses, prescriptions, or
              clinical advice. In a medical emergency, contact local emergency services or the
              clinic&apos;s emergency phone number immediately.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Acceptable use</h2>
            <p>
              Users agree not to submit fraudulent appointment requests, spam clinic portals, or
              attempt to disrupt public booking APIs or MCP endpoints.
            </p>
          </section>
        </div>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
