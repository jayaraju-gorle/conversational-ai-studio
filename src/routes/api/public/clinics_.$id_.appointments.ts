import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/clinics_/$id_/appointments")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      OPTIONS: async () => {
        const { publicCorsPreflight } = await import("@/lib/server/ai-booking.server");
        return publicCorsPreflight();
      },
      POST: async ({ request, params }) => {
        const { createPublicAppointment, publicJson, siteOrigin } =
          await import("@/lib/server/ai-booking.server");
        const body = await request.json().catch(() => null);
        const result = await createPublicAppointment(siteOrigin(request), params.id, body);
        return publicJson(result, result.status);
      },
    },
  },
});
