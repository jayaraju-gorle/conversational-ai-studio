import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/openapi.json")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      OPTIONS: async () => {
        const { publicCorsPreflight } = await import("@/lib/server/ai-booking.server");
        return publicCorsPreflight();
      },
      GET: async ({ request }) => {
        const { buildOpenApiSpec } = await import("@/lib/ai-booking");
        const { publicJson, siteOrigin } = await import("@/lib/server/ai-booking.server");
        return publicJson(buildOpenApiSpec(siteOrigin(request)));
      },
    },
  },
});
