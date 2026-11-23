import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, QrCode } from "lucide-react";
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
      </div>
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
