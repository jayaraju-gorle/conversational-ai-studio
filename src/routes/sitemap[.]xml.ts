import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { sitemapStaticEntries, sitemapXML } from "@/lib/sitemap";

// TODO: If empty, configure the public site origin before publishing.
const BASE_URL = "https://conversationalaistudio.online";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        if (!BASE_URL) {
          return new Response("Sitemap domain not configured", {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          });
        }
        const router = await getRouterInstance();
        const staticEntries = sitemapStaticEntries(router);
        const { listPublicClinics } = await import("@/lib/server/ai-booking.server");
        const { PUBLIC_SAMPLE_BUSINESS_ID } = await import("@/lib/public-clinic-demo");
        const clinics = await listPublicClinics(BASE_URL).catch(() => []);
        const clinicEntries = clinics
          .filter((c) => c.id !== PUBLIC_SAMPLE_BUSINESS_ID && (c.short_code || c.id))
          .map((c) => ({
            path: c.short_code
              ? `/c/${encodeURIComponent(c.slug)}`
              : `/web-agent/${encodeURIComponent(c.id)}`,
            priority: 0.8,
          }));
        const entries = [...staticEntries, ...clinicEntries];
        if (entries.length === 0) {
          return new Response(
            'No pages are included in this sitemap. Check route decisions and ancestor exclusions. Setting "exclude-subtree" on the root excludes the entire site.',
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
