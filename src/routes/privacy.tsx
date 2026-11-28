import { createFileRoute } from "@tanstack/react-router";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true, sitemapPriority: 0.3 },
  head: () => ({
    meta: [
      { title: "Privacy Policy — Conversational Flows Studio" },
      {
        name: "description",
        content:
          "How Conversational Flows Studio collects, uses, and protects clinic and patient appointment request information across web, WhatsApp, voice, and AI assistants.",
      },
    ],
    links: [{ rel: "canonical", href: "https://conversationalaistudio.online/privacy" }],
  }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Legal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: November 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Who we are</h2>
            <p>
              Conversational Flows Studio (<code>conversationalaistudio.online</code>) provides
              24/7 AI appointment receptionists and booking tools for independent clinics, dental
              hospitals, and medical practices across website chat, WhatsApp, phone, and AI
              assistants such as ChatGPT and Claude.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Information we collect</h2>
            <p>
              When a patient submits an appointment request through a clinic&apos;s booking page,
              WhatsApp assistant, phone line, or an AI assistant plugin (such as ChatGPT or Claude),
              we collect only the details needed to schedule the visit:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Patient name and phone number</li>
              <li>Preferred appointment day and time</li>
              <li>Optional preferred doctor, specialty, or short reason for the visit</li>
              <li>The booking channel (for example, Website, WhatsApp, ChatGPT, or Claude)</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              3. How we use and share information
            </h2>
            <p>
              Appointment request details are delivered directly to the selected clinic&apos;s
              secure staff and admin portal so the clinic&apos;s front desk can confirm, reschedule,
              or follow up on the visit. We do not sell patient contact details to third parties or
              use patient appointment records for advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Data retention &amp; deletion</h2>
            <p>
              Clinic administrators manage their own appointment records in their portal and may
              delete appointment requests at any time. Patients may also request deletion of their
              booking details by contacting the clinic directly or reaching out to our support team.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">5. Contact</h2>
            <p>
              For privacy questions or data deletion requests, visit{" "}
              <a
                href="https://conversationalaistudio.online"
                className="text-foreground underline underline-offset-4"
              >
                conversationalaistudio.online
              </a>{" "}
              or contact the clinic listed on your booking confirmation.
            </p>
          </section>
        </div>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
