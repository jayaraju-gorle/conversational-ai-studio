import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Copy, ExternalLink, QrCode, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PortalQrPanel } from "@/components/clinic/PortalQrPanel";
import { getClinicAdminKey } from "@/lib/portal.functions";

export function BusinessPortalLinks({
  clinicId,
  portalToken,
}: {
  clinicId: string;
  portalToken?: string;
}) {
  const [showQr, setShowQr] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const getKey = useServerFn(getClinicAdminKey);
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
            to="/web-agent/$id"
            params={{ id: clinicId }}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="h-4 w-4" /> Web demo portal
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
              Connect ChatGPT, Claude, Gemini &amp; AI Search
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Use these public endpoints to connect Claude (MCP), ChatGPT Custom GPTs (OpenAPI),
              and AI search crawlers directly to this clinic&apos;s booking portal.
            </p>
          </div>
          {[
            { label: "Claude / ChatGPT MCP Server", url: `${origin}/api/public/mcp` },
            { label: "ChatGPT Actions (OpenAPI 3.1)", url: `${origin}/api/public/openapi.json` },
            { label: "AI Discovery Manifest (llms.txt)", url: `${origin}/llms.txt` },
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
        </div>
      )}
      {showQr && adminUrl && staffUrl && (
        <div className="max-w-2xl pt-2">
          <PortalQrPanel
            cards={[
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
