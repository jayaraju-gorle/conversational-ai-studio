import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ClinicWizard } from "@/components/clinic/ClinicWizard";
import { emptyClinic } from "@/lib/clinic";
import { useSiteAdmin } from "@/hooks/use-site-admin";
import { LoadingIndicator } from "@/components/LoadingIndicator";

export const Route = createFileRoute("/_authenticated/clinics/new")({
  staticData: { sitemap: false },
  validateSearch: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().optional(),
    address: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "New business — Conversational Flows Studio" },
      { name: "description", content: "Onboard a business: details, opening hours, team and fees, then a practice call." },
      { property: "og:title", content: "New business — Conversational Flows Studio" },
      { property: "og:description", content: "Onboard a business: details, opening hours, team and fees, then a practice call." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewClinic,
});

function NewClinic() {
  const { user } = Route.useRouteContext();
  const prefill = Route.useSearch();
  const admin = useSiteAdmin(user.id);
  if (admin.isLoading) return <main className="p-6"><LoadingIndicator /></main>;
  if (!admin.data) return <main className="p-6 text-sm text-muted-foreground">Only site administrators can add businesses.</main>;
  const initial = {
    ...emptyClinic(),
    ...(prefill.name ? { name: prefill.name } : {}),
    ...(prefill.phone ? { phone: prefill.phone } : {}),
    ...(prefill.email ? { email: prefill.email } : {}),
    ...(prefill.address ? { address: prefill.address } : {}),
  };
  return (
    <main className="w-full p-4 sm:p-6">
      <h1 className="mx-auto mb-6 max-w-3xl text-2xl font-semibold">Set up a business</h1>
      <ClinicWizard userId={user.id} initial={initial} />
    </main>
  );
}
