import { createFileRoute, redirect } from "@tanstack/react-router";
import { buildClinicSlug } from "@/lib/ai-booking";
import { getClinicPublicInfo } from "@/lib/portal.functions";

// Legacy /web-agent/:id links permanently redirect to the single SEO booking URL (/c/:slug).
export const Route = createFileRoute("/web-agent_/$id")({
  staticData: { sitemap: false },
  beforeLoad: async ({ params }) => {
    let slug = params.id;
    try {
      const clinic = await getClinicPublicInfo({ data: { id: params.id } });
      if (clinic?.shortCode) {
        slug = buildClinicSlug(clinic.name, clinic.shortCode);
      }
    } catch {
      // Fall back to redirecting with the original param; /c/$slug handles lookup cleanly.
    }
    throw redirect({
      to: "/c/$slug",
      params: { slug },
      replace: true,
    });
  },
  component: () => null,
});
