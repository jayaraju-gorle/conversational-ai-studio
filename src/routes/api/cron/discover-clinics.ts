import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const BodySchema = z
  .object({
    limit: z.number().int().min(1).max(25).optional(),
    dryRun: z.boolean().optional(),
    force: z.boolean().optional(),
  })
  .optional();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function authenticateDiscoveryCron(request: Request): Promise<Response | null> {
  // 1. Standard Lovable Cloud cron secret (LOVABLE_CRON_SECRET / LOVABLE_CRON_SECRET_PREVIOUS)
  if (process.env["LOVABLE_CRON_SECRET"]) {
    const lovableCheck = await authenticateCronRequest(request);
    if (!lovableCheck) return null;
  }

  // 2. Dedicated secret for GitHub Actions daily workflow (CLINIC_DISCOVERY_CRON_SECRET)
  const dedicated = process.env["CLINIC_DISCOVERY_CRON_SECRET"]?.trim();
  if (dedicated) {
    const match = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "");
    const supplied = match?.[1];
    if (!supplied) return json({ error: "Unauthorized" }, 401);
    const { createHash, timingSafeEqual } = await import("node:crypto");
    const digest = (v: string) => createHash("sha256").update(v, "utf8").digest();
    if (timingSafeEqual(digest(supplied), digest(dedicated))) return null;
    return json({ error: "Unauthorized" }, 401);
  }

  if (!process.env["LOVABLE_CRON_SECRET"]) {
    return json(
      { error: "Neither LOVABLE_CRON_SECRET nor CLINIC_DISCOVERY_CRON_SECRET is configured." },
      500,
    );
  }
  return json({ error: "Unauthorized" }, 401);
}

export const Route = createFileRoute("/api/cron/discover-clinics")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateDiscoveryCron(request);
        if (denied) return denied;

        const rawBody = await request.json().catch(() => undefined);
        const parsed = BodySchema.safeParse(rawBody);
        if (!parsed.success) return json({ error: "Invalid request body" }, 400);

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { runAutomatedClinicDiscovery } = await import(
            "@/lib/server/clinic-discovery.server"
          );
          const origin = new URL(request.url).origin;
          const result = await runAutomatedClinicDiscovery(supabaseAdmin, {
            limit: parsed.data?.limit,
            dryRun: parsed.data?.dryRun,
            force: parsed.data?.force,
            siteOrigin: origin.includes("conversationalaistudio.online")
              ? origin
              : "https://conversationalaistudio.online",
          });
          return json({
            ok: result.ok,
            skipped: result.skipped ?? false,
            reason: result.reason ?? null,
            summary: result.summary,
            nextCursor: {
              hubIndex: result.state.currentHubIndex,
              hubLabel: result.state.hubs[result.state.currentHubIndex]?.label ?? null,
              radiusKm: result.state.radiiKm[result.state.currentRadiusIndex] ?? null,
              totalAddedAllTime: result.state.totalAddedAllTime,
            },
          });
        } catch (err) {
          console.error("discover-clinics cron failed", err);
          return json(
            {
              ok: false,
              error: err instanceof Error ? err.message : "Clinic discovery run failed",
            },
            500,
          );
        }
      },
    },
  },
});
