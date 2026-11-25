import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/clinics")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      OPTIONS: async () => {
        const { publicCorsPreflight } = await import("@/lib/server/ai-booking.server");
        return publicCorsPreflight();
      },
      GET: async ({ request }) => {
        const { listPublicClinics, publicJson, siteOrigin } =
          await import("@/lib/server/ai-booking.server");
        const query = new URL(request.url).searchParams.get("q") ?? undefined;
        const clinics = await listPublicClinics(siteOrigin(request), query);
        return publicJson({ clinics });
      },
    },
  },
});
