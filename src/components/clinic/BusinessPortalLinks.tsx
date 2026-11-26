import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Copy, ExternalLink, MapPin, QrCode, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PortalQrPanel } from "@/components/clinic/PortalQrPanel";
import { buildClinicSlug } from "@/lib/ai-booking";
import { getClinicAdminKey, pingClinicIndexNow } from "@/lib/portal.functions";

export function BusinessPortalLinks({
  clinicId,
  clinicName,
  shortCode,
  portalToken,
}: {
  clinicId: string;
  clinicName?: string;
  shortCode?: string;
  portalToken?: string;
}) {
  const [showQr, setShowQr] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [pingingIndexNow, setPingingIndexNow] = useState(false);
  const getKey = useServerFn(getClinicAdminKey);
  const pingIndexNow = useServerFn(pingClinicIndexNow);
  const admin = useQuery({
    queryKey: ["clinic-admin-key", clinicId],
    enabled: Boolean(portalToken),
    queryFn: () => getKey({ data: { clinicId } }),
    staleTime: 0,
    gcTime: 0,
  });

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://conversationalaistudio.online";
  const staffUrl = portalToken ? `${origin}/portal/${portalToken}` : null;
  const adminUrl =
    portalToken && admin.data?.adminKey ? `${staffUrl}?admin=${admin.data.adminKey}` : null;
  const bookingSlug =
    clinicName && shortCode ? buildClinicSlug(clinicName, shortCode) : shortCode || clinicId;
  const seoBookingUrl = `${origin}/c/${encodeURIComponent(bookingSlug)}`;

  return (
    <section
      className="space-y-3 border-t border-border pt-5"
      aria-labelledby="business-portals-heading"
    >
      <h2 id="business-portals-heading" className="font-semibold">
        Portals
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link
            to="/c/$slug"
            params={{ slug: bookingSlug }}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="h-4 w-4" /> Booking portal
          </Link>
        </Button>
        {portalToken && (
          <>
            {admin.data ? (
              <Button asChild variant="outline">
                <a
                  href={`/portal/${portalToken}?admin=${admin.data.adminKey}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-4 w-4" /> Admin portal
                </a>
              </Button>
            ) : (
              <Button
                variant="outline"
                loading={admin.isLoading}
                loadingLabel="Opening access…"
                disabled
              >
                Admin portal
              </Button>
            )}
            <Button asChild variant="outline">
              <a href={`/portal/${portalToken}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" /> Staff portal
              </a>
            </Button>
            <Button
              type="button"
              variant={showQr ? "secondary" : "outline"}
              disabled={!adminUrl}
              onClick={() => setShowQr((s) => !s)}
            >
              <QrCode className="h-4 w-4" />
              {showQr ? "Hide QRs" : "Show QRs"}
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void navigator.clipboard.writeText(seoBookingUrl);
            toast.success(
              "Booking link copied — paste into Google Business Profile ('Booking link') or WhatsApp Business.",
            );
          }}
        >
          <MapPin className="h-4 w-4" />
          Copy booking link
        </Button>
        <Button
          type="button"
          variant={showAi ? "secondary" : "outline"}
          onClick={() => setShowAi((s) => !s)}
        >
          <Sparkles className="h-4 w-4" />
          {showAi ? "Hide AI Channels" : "AI Chatbots (ChatGPT / Claude)"}
        </Button>
      </div>
      {showAi && (
        <div className="max-w-2xl space-y-2.5 rounded-2xl border border-border bg-card p-4 text-xs shadow-sm">
          <div>
            <p className="font-semibold text-foreground">
              Connect ChatGPT, Claude, Gemini &amp; Google Maps
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Add the SEO booking link to the clinic&apos;s Google Business Profile &amp; WhatsApp,
              and use the MCP / OpenAPI endpoints for ChatGPT and Claude plugins.
            </p>
          </div>
          {[
            { label: "Google Maps & WhatsApp Booking Link (SEO)", url: seoBookingUrl },
            { label: "ChatGPT / Claude MCP Server", url: `${origin}/api/public/mcp` },
            { label: "OpenAPI 3.1 Spec", url: `${origin}/api/public/openapi.json` },
            { label: "AI Discovery Manifest (llms.txt)", url: `${origin}/llms.txt` },
            { label: "Privacy Policy (OpenAI submission)", url: `${origin}/privacy` },
            { label: "Terms of Service (OpenAI submission)", url: `${origin}/terms` },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground">{item.label}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{item.url}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(item.url);
                  toast.success(`${item.label} URL copied`);
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
            </div>
          ))}
          {clinicName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-primary/5 px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium text-foreground">Instant AI Search Indexing (IndexNow)</p>
                <p className="text-[11px] text-muted-foreground">
                  Auto-pings Bing, ChatGPT Search &amp; Copilot whenever clinic details are saved.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={pingingIndexNow}
                loadingLabel="Pinging…"
                onClick={async () => {
                  setPingingIndexNow(true);
                  try {
                    const res = await pingIndexNow({
                      data: {
                        clinicId,
                        name: clinicName,
                        ...(shortCode ? { shortCode } : {}),
                        origin,
                        force: true,
                      },
                    });
                    if (res.ok) {
                      toast.success("Submitted clinic booking URL to IndexNow (Bing / ChatGPT Search)");
                    } else {
                      toast.error(res.reason || "IndexNow ping failed.");
                    }
                  } catch {
                    toast.error("Couldn't reach IndexNow right now.");
                  } finally {
                    setPingingIndexNow(false);
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" />
                Ping IndexNow
              </Button>
            </div>
          )}
        </div>
      )}
      {showQr && adminUrl && staffUrl && (
        <div className="max-w-3xl pt-2">
          <PortalQrPanel
            cards={[
              {
                key: "patient",
                role: "patient",
                title: "Patient Booking QR",
                subtitle: "Print for reception, posters & visiting cards (book 24/7)",
                url: seoBookingUrl,
                openLabel: "Open Booking",
              },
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
            ]}
          />
        </div>
      )}
      {admin.isError && (
        <p className="text-sm text-destructive">Couldn&apos;t load the admin portal link.</p>
      )}
    </section>
  );
}
