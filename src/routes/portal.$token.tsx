import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, ExternalLink, QrCode } from "lucide-react";
import { LoadingIndicator } from "@/components/LoadingIndicator";
import { ClinicPortalView } from "@/components/clinic/ClinicPortalView";
import { PortalQrPanel, type PortalQrCardItem } from "@/components/clinic/PortalQrPanel";
import { Button } from "@/components/ui/button";
import { buildClinicSlug } from "@/lib/ai-booking";
import { getPortal, savePortalClinic, setPortalStatus } from "@/lib/portal.functions";

export const Route = createFileRoute("/portal/$token")({
  staticData: { sitemap: false },
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    admin: typeof search["admin"] === "string" ? search["admin"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Assistant portal — Conversational Flows Studio" },
      {
        name: "description",
        content: "Review and confirm incoming appointment requests for your business.",
      },
      { property: "og:title", content: "Assistant portal — Conversational Flows Studio" },
      {
        property: "og:description",
        content: "Review and confirm incoming appointment requests for your business.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Portal,
});

function Portal() {
  const { token } = Route.useParams();
  const { admin } = Route.useSearch();
  const navigate = useNavigate();
  const [showQr, setShowQr] = useState(false);
  const load = useServerFn(getPortal);
  const updateStatus = useServerFn(setPortalStatus);
  const saveDetails = useServerFn(savePortalClinic);
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["portal", token, admin ?? "staff"],
    queryFn: () => load({ data: { token, adminKey: admin } }),
    refetchInterval: 20000,
    retry: false,
  });

  if (q.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <LoadingIndicator label="Opening clinic portal…" />
      </main>
    );
  }
  if (q.isError || !q.data) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <p className="font-semibold">This portal link is no longer valid</p>
          <p className="mt-2 text-sm text-muted-foreground">
            It may have been replaced. Ask your clinic admin to share the current portal link.
          </p>
        </div>
      </main>
    );
  }

  const isAdminView = q.data.role === "admin" && Boolean(admin);
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://conversationalaistudio.online";
  const staffUrl = `${origin}/portal/${token}`;
  const adminUrl = admin ? `${staffUrl}?admin=${admin}` : null;
  const bookingUrl =
    isAdminView && q.data.shortCode
      ? `${origin}/c/${encodeURIComponent(buildClinicSlug(q.data.clinic.name, q.data.shortCode))}`
      : null;

  const qrCards: PortalQrCardItem[] =
    isAdminView && adminUrl
      ? [
          ...(bookingUrl
            ? [
                {
                  key: "patient",
                  role: "patient" as const,
                  title: "Patient Booking QR",
                  subtitle: "Print for reception, posters & visiting cards (book 24/7)",
                  url: bookingUrl,
                  openLabel: "Open Booking",
                },
              ]
            : []),
          {
            key: "admin",
            role: "admin",
            title: "Clinic Admin QR",
            subtitle: "Chief Doctor / Manager (Appointments, Conversations & Clinic Info)",
            url: adminUrl,
            openLabel: "Open Admin",
          },
          {
            key: "staff",
            role: "staff",
            title: "Support Staff QR",
            subtitle: "Front Desk / Receptionist (Appointments & Conversations)",
            url: staffUrl,
            openLabel: "Open Staff",
          },
        ]
      : [];

  return (
    <div className="min-h-screen bg-background">
      {isAdminView && (
        <>
          <div className="border-b border-border bg-card px-4 py-2 text-xs">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Clinic Portal · <span className="text-foreground">Admin view</span>
              </span>
              <div className="flex items-center gap-1.5">
                {bookingUrl && (
                  <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                    <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Booking page
                    </a>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  onClick={() => setShowQr((s) => !s)}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  {showQr ? "Hide QRs" : "Show QRs"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  onClick={() => {
                    setShowQr(false);
                    void navigate({
                      to: "/portal/$token",
                      params: { token },
                      search: { admin: undefined },
                    });
                  }}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Switch to Staff
                </Button>
              </div>
            </div>
          </div>

          {showQr && (
            <div className="mx-auto max-w-3xl px-4 py-4">
              <PortalQrPanel cards={qrCards} />
            </div>
          )}
        </>
      )}

      <ClinicPortalView
        clinicName={q.data.clinic.name}
        role={q.data.role}
        requests={q.data.requests}
        conversations={q.data.conversations}
        details={q.data.details}
        shortCode={q.data.shortCode}
        bookingUrl={bookingUrl}
        onStatusChange={async (id, status) => {
          await updateStatus({ data: { token, id, status } });
          await qc.invalidateQueries({ queryKey: ["portal", token] });
        }}
        onSaveDetails={
          isAdminView && admin
            ? async (clinic, shortCode) => {
                await saveDetails({
                  data: {
                    token,
                    adminKey: admin,
                    clinic,
                    ...(shortCode ? { shortCode } : {}),
                    origin,
                  },
                });
                await qc.invalidateQueries({ queryKey: ["portal", token] });
              }
            : undefined
        }
      />
    </div>
  );
}
