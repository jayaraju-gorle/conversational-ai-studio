import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  Star,
  Stethoscope,
} from "lucide-react";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  listPublicDirectoryClinics,
  type PublicDirectoryClinic,
} from "@/lib/portal.functions";

const PAGE_URL = "https://conversationalaistudio.online/clinics";
const PAGE_TITLE = "Clinics Directory — Book Doctor Appointments Online 24/7";
const PAGE_DESCRIPTION =
  "Browse onboarded clinics and hospitals across India. Check doctor schedules, consultation fees, and book appointments 24/7 via web chat, voice, WhatsApp, or phone.";
const PAGE_SIZE = 24;

const KNOWN_CITIES = [
  "Hyderabad",
  "Bengaluru",
  "Mumbai",
  "Pune",
  "Chennai",
  "Delhi",
] as const;

function detectCity(address: string): string | null {
  const lower = address.toLowerCase();
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city.toLowerCase())) return city;
  }
  if (lower.includes("bangalore")) return "Bengaluru";
  if (lower.includes("secunderabad") || lower.includes("telangana")) return "Hyderabad";
  return null;
}

function openAssistantBubble() {
  const toggle = document.querySelector<HTMLButtonElement>("[data-site-assistant-toggle]");
  if (toggle && toggle.getAttribute("aria-label") !== "Close chat") toggle.click();
}

function buildDirectoryJsonLd(clinics: PublicDirectoryClinic[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: clinics.length,
      itemListElement: clinics.slice(0, 100).map((clinic, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: clinic.name,
        url: `https://conversationalaistudio.online/c/${encodeURIComponent(clinic.slug)}`,
      })),
    },
  };
}

type ClinicsDirectorySearch = {
  page?: number | undefined;
  q?: string | undefined;
  city?: string | undefined;
};

export const Route = createFileRoute("/clinics/")({
  staticData: { sitemap: true, sitemapPriority: 0.9 },
  validateSearch: (search: Record<string, unknown>): ClinicsDirectorySearch => {
    const rawPage = Number(search["page"]);
    const page = Number.isFinite(rawPage) && rawPage > 1 ? Math.floor(rawPage) : undefined;
    const q = typeof search["q"] === "string" && search["q"].trim() ? search["q"].trim() : undefined;
    const city =
      typeof search["city"] === "string" && search["city"].trim()
        ? search["city"].trim()
        : undefined;
    return {
      ...(page ? { page } : {}),
      ...(q ? { q } : {}),
      ...(city ? { city } : {}),
    };
  },
  loader: async () => {
    try {
      return await listPublicDirectoryClinics();
    } catch {
      return [] as PublicDirectoryClinic[];
    }
  },
  head: ({ loaderData }) => {
    const clinics = loaderData ?? [];
    return {
      meta: [
        { title: PAGE_TITLE },
        { name: "description", content: PAGE_DESCRIPTION },
        { property: "og:title", content: PAGE_TITLE },
        { property: "og:description", content: PAGE_DESCRIPTION },
        { property: "og:url", content: PAGE_URL },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: PAGE_URL }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(buildDirectoryJsonLd(clinics)),
        },
      ],
    };
  },
  component: ClinicsDirectoryPage,
});

function ClinicsDirectoryPage() {
  const clinics = Route.useLoaderData();
  const searchParams = Route.useSearch();
  const [query, setQuery] = useState(searchParams.q ?? "");
  const [selectedCity, setSelectedCity] = useState(searchParams.city ?? "");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const availableCities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of clinics) {
      const city = detectCity(c.address);
      if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [clinics]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clinics.filter((c) => {
      if (verifiedOnly && c.claimStatus !== "claimed") return false;
      if (selectedCity && detectCity(c.address) !== selectedCity) return false;
      if (!q) return true;
      const haystack = [
        c.name,
        c.address,
        c.shortCode,
        ...c.doctors.map((d) => `${d.name} ${d.specialty}`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clinics, query, selectedCity, verifiedOnly]);

  const isFiltering = Boolean(query.trim() || selectedCity || verifiedOnly);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = isFiltering ? 1 : Math.min(searchParams.page ?? 1, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <PublicSiteHeader current="clinics" />

      <main className="mx-auto max-w-6xl space-y-8 px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        <section className="space-y-4">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Stethoscope className="h-3.5 w-3.5 text-primary" />
            24/7 AI Appointment Directory · {clinics.length} Onboarded Clinic
            {clinics.length === 1 ? "" : "s"}
          </p>
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Find a clinic &amp; book appointments 24/7
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Browse participating clinics, check doctor schedules and consultation fees, or ask
                Mirai to recommend a clinic and request a slot on your behalf. Own a listed clinic?
                Open your page to claim and manage it directly.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={openAssistantBubble}>
                <Sparkles className="h-4 w-4" />
                Ask Mirai to book
              </Button>
              <Button asChild variant="outline">
                <a href="/#get-started">Add your clinic</a>
              </Button>
            </div>
          </div>
        </section>

        {/* Search & Filters */}
        <section
          aria-label="Filter clinics"
          className="space-y-3 rounded-xl border border-border bg-card/60 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by clinic name, locality, city, doctor, or specialty…"
                className="pl-9"
                aria-label="Search clinics"
              />
            </div>
            <Button
              type="button"
              variant={verifiedOnly ? "default" : "outline"}
              size="sm"
              className="shrink-0"
              onClick={() => setVerifiedOnly((v) => !v)}
            >
              <BadgeCheck className="h-4 w-4" />
              Verified only
            </Button>
          </div>

          {availableCities.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCity("")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedCity === ""
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                All cities ({clinics.length})
              </button>
              {availableCities.map(([city, count]) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setSelectedCity((prev) => (prev === city ? "" : city))}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selectedCity === city
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {city} ({count})
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Clinic Cards */}
        {pageItems.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <p className="font-medium text-foreground">No clinics matched your filter.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try clearing your search or ask Mirai to help find a clinic.
            </p>
            {(query || selectedCity || verifiedOnly) && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setQuery("");
                  setSelectedCity("");
                  setVerifiedOnly(false);
                }}
              >
                Reset filters
              </Button>
            )}
          </div>
        ) : (
          <section
            aria-label="Clinics list"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {pageItems.map((clinic) => {
              const waHref = clinic.shortCode
                ? `https://wa.me/916302392274?text=${encodeURIComponent(`TRY ${clinic.shortCode.toUpperCase()}`)}`
                : null;
              return (
                <article
                  key={clinic.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 text-base font-semibold leading-snug text-foreground">
                        <Link
                          to="/c/$slug"
                          params={{ slug: clinic.slug }}
                          className="hover:text-primary hover:underline"
                        >
                          {clinic.name}
                        </Link>
                      </h2>
                      {clinic.claimStatus === "claimed" ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <BadgeCheck className="h-3 w-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          <Building2 className="h-3 w-3" />
                          Claimable
                        </span>
                      )}
                    </div>

                    {clinic.rating != null && (
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <strong className="text-foreground">{clinic.rating.toFixed(1)}</strong>
                        {clinic.reviews != null && <span>({clinic.reviews} Google reviews)</span>}
                      </p>
                    )}

                    {clinic.address && (
                      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="line-clamp-2">{clinic.address}</span>
                      </p>
                    )}

                    {clinic.doctors.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        <strong className="text-foreground">
                          {clinic.doctors.length} doctor{clinic.doctors.length === 1 ? "" : "s"}:
                        </strong>{" "}
                        {clinic.doctors
                          .slice(0, 2)
                          .map((d) => `${d.name}${d.fee ? ` (${d.fee})` : ""}`)
                          .join(", ")}
                        {clinic.doctors.length > 2 ? ` +${clinic.doctors.length - 2} more` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                    <Button asChild size="sm">
                      <Link to="/c/$slug" params={{ slug: clinic.slug }}>
                        Book 24/7
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    {waHref && (
                      <Button asChild size="sm" variant="ghost">
                        <a href={waHref} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* SSR-crawlable Pagination */}
        {!isFiltering && totalPages > 1 && (
          <nav
            aria-label="Clinics pagination"
            className="flex flex-wrap items-center justify-center gap-2 pt-2"
          >
            {currentPage > 1 && (
              <Button asChild variant="outline" size="sm">
                <Link
                  to="/clinics"
                  search={currentPage - 1 > 1 ? { page: currentPage - 1 } : {}}
                >
                  Previous
                </Link>
              </Button>
            )}
            <span className="px-2 text-xs text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>
            {currentPage < totalPages && (
              <Button asChild variant="outline" size="sm">
                <Link to="/clinics" search={{ page: currentPage + 1 }}>
                  Next
                </Link>
              </Button>
            )}
          </nav>
        )}
      </main>

      <PublicSiteFooter />
    </div>
  );
}
