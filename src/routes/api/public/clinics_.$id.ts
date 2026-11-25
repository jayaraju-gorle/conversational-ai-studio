import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/clinics_/$id")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      OPTIONS: async () => {
        const { publicCorsPreflight } = await import("@/lib/server/ai-booking.server");
        return publicCorsPreflight();
      },
      GET: async ({ request, params }) => {
        const { getPublicClinicDetails, publicJson, siteOrigin } =
          await import("@/lib/server/ai-booking.server");
        const clinic = await getPublicClinicDetails(siteOrigin(request), params.id);
        if (!clinic) return publicJson({ error: "Clinic not found" }, 404);
        return publicJson(clinic);
      },
    },
  },
});
