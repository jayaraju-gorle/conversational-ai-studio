import { createFileRoute } from "@tanstack/react-router";
import { SimpleRoiLanding } from "@/components/integrations/SimpleRoiLanding";

const PAGE_URL = "https://conversationalaistudio.online/roi-calculator";
const PAGE_TITLE = "Clinic Missed-Call ROI Calculator | Start Your Free Pilot — Mirai";
const PAGE_DESCRIPTION =
  "See in 10 seconds how much extra monthly profit your clinic can recover from missed calls and unanswered WhatsApp chats, then start your free 2-week pilot.";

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
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Clinic Missed-Call & WhatsApp ROI Calculator",
          url: PAGE_URL,
          applicationCategory: "BusinessApplication",
          operatingSystem: "All",
          isAccessibleForFree: true,
          description: PAGE_DESCRIPTION,
        }),
      },
    ],
  }),
  component: SimpleRoiLanding,
});
