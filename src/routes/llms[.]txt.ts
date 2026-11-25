import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/llms.txt")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { buildLlmsTxt, siteOrigin } = await import("@/lib/server/ai-booking.server");
        const content = await buildLlmsTxt(siteOrigin(request));
        return new Response(content, {
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "Cache-Control": "public, max-age=600",
          },
        });
      },
    },
  },
});
