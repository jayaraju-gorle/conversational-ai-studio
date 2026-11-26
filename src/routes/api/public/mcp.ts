import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/mcp")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      OPTIONS: async () => {
        const { publicCorsPreflight } = await import("@/lib/server/ai-booking.server");
        return publicCorsPreflight();
      },
      GET: async ({ request }) => {
        const { publicJson, siteOrigin } = await import("@/lib/server/ai-booking.server");
        const origin = siteOrigin(request);
        return publicJson({
          name: "conversational-ai-studio-clinics",
          protocol: "MCP (Streamable HTTP JSON-RPC 2.0)",
          endpoint: `${origin}/api/public/mcp`,
          openapi: `${origin}/api/public/openapi.json`,
          privacy_policy_url: `${origin}/privacy`,
          terms_of_service_url: `${origin}/terms`,
          tools: ["search_clinics", "get_clinic_details", "book_clinic_appointment"],
        });
      },
      POST: async ({ request }) => {
        const { handleMcpPost } = await import("@/lib/server/ai-booking.server");
        return handleMcpPost(request);
      },
    },
  },
});
