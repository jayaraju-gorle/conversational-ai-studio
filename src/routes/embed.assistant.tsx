import { createFileRoute } from "@tanstack/react-router";
import { EmbeddedClinicAssistant } from "@/components/SiteAssistant";

export const Route = createFileRoute("/embed/assistant")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>) => ({
    clinicId: typeof search["clinicId"] === "string" ? search["clinicId"].trim() || undefined : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mirai · 24/7 Clinic Assistant" },
      { name: "description", content: "Talk with Mirai, your 24/7 assistant for business questions and appointment inquiries." },
      { property: "og:title", content: "Mirai · 24/7 Clinic Assistant" },
      { property: "og:description", content: "Talk with Mirai, your 24/7 assistant for business questions and appointment inquiries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EmbedAssistantPage,
});

function EmbedAssistantPage() {
  const { clinicId } = Route.useSearch();
  return <EmbeddedClinicAssistant clinicId={clinicId} />;
}
