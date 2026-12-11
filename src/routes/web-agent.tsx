import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { WebAgentStorefront } from "@/components/WebAgentStorefront";
import { getAuraPublicInfo } from "@/lib/portal.functions";

const PAGE_URL = "https://conversationalaistudio.online/web-agent";
const PAGE_TITLE = "24/7 Website Chat & Voice Assistant for Clinics — Live Demo";
const PAGE_DESCRIPTION =
  "A 24/7 chat & voice assistant bubble for your clinic's website. Answers timings, fees and FAQs, and collects appointment requests. Try the live sample clinic.";

const WEB_AGENT_SOFTWARE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Mirai 24/7 Website Chat & Voice Assistant for Clinics",
  applicationCategory: "HealthApplication",
  operatingSystem: "Web, Phone, WhatsApp",
  url: PAGE_URL,
  description: PAGE_DESCRIPTION,
  featureList: [
    "24/7 typed chat and browser voice assistant for clinic websites",
    "Answers doctor timings, consultation fees, clinic directions, and FAQs",
    "Captures structured appointment requests for front-desk staff confirmation",
    "Carries visitor context seamlessly across website, WhatsApp, and phone",
    "Strict medical safety boundary that directs emergencies to 108",
  ],
};

const WEB_AGENT_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What does the 24/7 clinic website assistant answer for patients?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Mirai answers clinic opening hours, doctor schedules, consultation fees, location directions, and clinic FAQs in typed chat or spoken voice, even after clinic hours.",
      },
    },
    {
      "@type": "Question",
      name: "Does the website assistant confirm bookings automatically or keep staff in control?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Mirai collects the patient's name, preferred doctor, and preferred slot, then sends the appointment request to your clinic team so your staff always confirms the final booking.",
      },
    },
    {
      "@type": "Question",
      name: "Does the website assistant carry conversation context to WhatsApp and phone?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. When a patient shares their phone number, Mirai links website chat, WhatsApp inquiries, and phone calls so visitors never have to repeat themselves.",
      },
    },
    {
      "@type": "Question",
      name: "Do we have to rebuild our clinic website to add Mirai?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Mirai embeds onto your existing clinic website while keeping your domain, branding, and phone number.",
      },
    },
  ],
};

export const Route = createFileRoute("/web-agent")({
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
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(WEB_AGENT_SOFTWARE_SCHEMA) },
      { type: "application/ld+json", children: JSON.stringify(WEB_AGENT_FAQ_SCHEMA) },
    ],
  }),
  component: WebAgentDemo,
});

function WebAgentDemo() {
  const fetchAura = useServerFn(getAuraPublicInfo);
  const { data: clinic } = useQuery({
    queryKey: ["aura-public-info"],
    queryFn: () => fetchAura(),
    refetchInterval: 20000,
    retry: false,
  });

  return <WebAgentStorefront clinic={clinic} isDemoPreview />;
}
