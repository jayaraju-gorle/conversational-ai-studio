import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WebAgentStorefront } from "@/components/WebAgentStorefront";
import { buildClinicJsonLd, buildClinicSlug } from "@/lib/ai-booking";
import { buildClinicSeoMeta } from "@/lib/clinic-seo";
import { getClinicPublicInfo } from "@/lib/portal.functions";

export const Route = createFileRoute("/c/$slug")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    try {
      return await getClinicPublicInfo({ data: { id: params.slug } });
    } catch {
      return null;
    }
  },
  head: ({ loaderData, params }) => {
    const clinicName = loaderData?.name?.trim();
    const seoMeta = clinicName && loaderData ? buildClinicSeoMeta(loaderData) : null;
    const title = seoMeta
      ? seoMeta.title
      : "Clinic not found — 24/7 Appointment Assistant";
    const description = seoMeta
      ? seoMeta.description
      : "The requested clinic booking page could not be found.";
    const canonicalSlug =
      loaderData && loaderData.shortCode
        ? buildClinicSlug(loaderData.name, loaderData.shortCode)
        : params.slug;
    const url = `https://conversationalaistudio.online/c/${encodeURIComponent(canonicalSlug)}`;
    const isInactivePilot =
      loaderData?.pilotStatus === "pending_approval" || loaderData?.pilotStatus === "rejected";
    const robotsDirective =
      !loaderData || isInactivePilot
        ? "noindex, nofollow"
        : loaderData.indexable === false
          ? "noindex, follow"
          : null;

    return {
      meta: [
        { title },
        { name: "description", content: description },
        ...(robotsDirective ? [{ name: "robots", content: robotsDirective }] : []),
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: url }],
      ...(loaderData && !isInactivePilot
        ? {
            scripts: [
              {
                type: "application/ld+json",
                children: JSON.stringify(buildClinicJsonLd(loaderData, url)),
              },
            ],
          }
        : {}),
    };
  },
  component: SeoClinicBookingPage,
});

function SeoClinicBookingPage() {
  const { slug } = Route.useParams();
  const initialClinic = Route.useLoaderData();
  const fetchClinic = useServerFn(getClinicPublicInfo);
  const { data: clinic, isLoading } = useQuery({
    queryKey: ["clinic-public-info", slug],
    queryFn: () => fetchClinic({ data: { id: slug } }),
    initialData: initialClinic ?? undefined,
    refetchInterval: 20000,
    retry: false,
  });

  useEffect(() => {
    if (clinic?.name?.trim()) {
      document.title = buildClinicSeoMeta(clinic).title;
    }
  }, [clinic]);

  if (isLoading && !clinic) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        Loading clinic booking page…
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 text-center shadow-lg">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Stethoscope className="h-5 w-5" />
          </span>
          <h1 className="text-xl font-semibold">Clinic not found</h1>
          <p className="text-sm text-muted-foreground">
            We couldn&apos;t find a clinic booking page matching{" "}
            <span className="font-mono text-foreground">{slug}</span>.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button asChild>
              <Link to="/web-agent">View public clinic demo</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                Back to Studio
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (clinic.pilotStatus === "pending_approval" || clinic.pilotStatus === "rejected") {
    const pending = clinic.pilotStatus === "pending_approval";
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 text-center shadow-lg">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Stethoscope className="h-5 w-5" />
          </span>
          <h1 className="text-xl font-semibold">
            {pending
              ? `${clinic.name} — Pilot under review`
              : `${clinic.name} — Assistant not active`}
          </h1>
          <p className="text-sm text-muted-foreground">
            {pending
              ? "This clinic's 24/7 AI booking page is being verified by our team and will go live as soon as the pilot is approved."
              : "This clinic's AI booking assistant is currently not active. Please contact the clinic directly or reach out to our team."}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button asChild>
              <Link to="/web-agent">Try Aura Health live demo</Link>
            </Button>
            <Button asChild variant="outline">
              <a href="/#contact-us">Contact us</a>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <WebAgentStorefront clinic={clinic} />;
}
