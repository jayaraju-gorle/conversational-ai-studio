import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertSiteAdmin(
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> },
  userId: string,
) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) {
    throw new Error("Admin access is required.");
  }
}

export const submitClinicClaimFn = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        clinicIdOrSlug: z.string().trim().min(1).max(160),
        claimantName: z.string().trim().min(2, "Please enter your name.").max(120),
        role: z.string().trim().min(1).max(80),
        email: z
          .string()
          .trim()
          .max(254)
          .refine(
            (v) => v === "" || z.string().email().safeParse(v).success,
            "Please enter a valid email address.",
          )
          .optional(),
        phone: z.string().trim().min(7, "Please enter a valid phone number.").max(40),
        note: z.string().trim().max(1000).optional(),
        requestType: z.enum(["claim", "update_or_remove"]).optional(),
        origin: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      throw new Error("Claim submission is temporarily unavailable.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { submitClinicClaim } = await import("@/lib/server/clinic-claim.server");
    return submitClinicClaim(supabaseAdmin, {
      clinicIdOrSlug: data.clinicIdOrSlug,
      claimantName: data.claimantName,
      role: data.role,
      email: data.email,
      phone: data.phone,
      note: data.note,
      requestType: data.requestType,
      siteOrigin: data.origin,
    });
  });

export const approveClinicClaimFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clinicId: z.string().uuid(),
        origin: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { approveClinicClaim } = await import("@/lib/server/clinic-claim.server");
    return approveClinicClaim(supabaseAdmin, {
      clinicId: data.clinicId,
      siteOrigin: data.origin,
      assignAdminRpc: async (email) => {
        const { error } = await context.supabase.rpc("assign_clinic_admin", {
          _clinic_id: data.clinicId,
          _email: email,
        });
        return !error;
      },
    });
  });

export const rejectClinicClaimFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clinicId: z.string().uuid(),
        reason: z.string().trim().max(400).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { rejectClinicClaim } = await import("@/lib/server/clinic-claim.server");
    return rejectClinicClaim(supabaseAdmin, {
      clinicId: data.clinicId,
      reason: data.reason,
    });
  });

export const getDiscoveryStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadDiscoveryState } = await import("@/lib/server/clinic-discovery.server");
    const state = await loadDiscoveryState(supabaseAdmin);
    return {
      state,
      placesApiConfigured: Boolean(process.env["GOOGLE_PLACES_API_KEY"]?.trim()),
      cronSecretConfigured: Boolean(
        process.env["LOVABLE_CRON_SECRET"]?.trim() ||
          process.env["CLINIC_DISCOVERY_CRON_SECRET"]?.trim(),
      ),
    };
  });

export const updateDiscoverySettingsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        enabled: z.boolean().optional(),
        dailyLimit: z.number().int().min(1).max(25).optional(),
        minRating: z.number().min(1).max(5).optional(),
        minReviews: z.number().int().min(0).max(5000).optional(),
        resetCursor: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadDiscoveryState, saveDiscoveryState } = await import(
      "@/lib/server/clinic-discovery.server"
    );
    const current = await loadDiscoveryState(supabaseAdmin);
    const next = {
      ...current,
      ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
      ...(data.dailyLimit !== undefined ? { dailyLimit: data.dailyLimit } : {}),
      ...(data.minRating !== undefined ? { minRating: data.minRating } : {}),
      ...(data.minReviews !== undefined ? { minReviews: data.minReviews } : {}),
      ...(data.resetCursor ? { currentHubIndex: 0, currentRadiusIndex: 0 } : {}),
    };
    await saveDiscoveryState(supabaseAdmin, next);
    return { ok: true as const, state: next };
  });

export const runDiscoveryNowFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        limit: z.number().int().min(1).max(25).optional(),
        dryRun: z.boolean().optional(),
        origin: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { runAutomatedClinicDiscovery } = await import("@/lib/server/clinic-discovery.server");
    return runAutomatedClinicDiscovery(supabaseAdmin, {
      limit: data.limit,
      dryRun: data.dryRun,
      force: true,
      ownerUserId: context.userId,
      siteOrigin: data.origin,
    });
  });

const discoveredPlaceSchema = z.object({
  id: z.string().min(1).max(200),
  displayName: z.object({ text: z.string().optional() }).optional(),
  formattedAddress: z.string().optional(),
  nationalPhoneNumber: z.string().optional(),
  internationalPhoneNumber: z.string().optional(),
  websiteUri: z.string().optional(),
  googleMapsUri: z.string().optional(),
  rating: z.number().optional(),
  userRatingCount: z.number().optional(),
  primaryType: z.string().optional(),
  types: z.array(z.string()).optional(),
  primaryTypeDisplayName: z.object({ text: z.string().optional() }).optional(),
  regularOpeningHours: z
    .object({
      periods: z
        .array(
          z.object({
            open: z
              .object({
                day: z.number().optional(),
                hour: z.number().optional(),
                minute: z.number().optional(),
              })
              .optional(),
            close: z
              .object({
                day: z.number().optional(),
                hour: z.number().optional(),
                minute: z.number().optional(),
              })
              .optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

export const searchClinicPlacesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        query: z.string().trim().min(2, "Enter at least 2 characters to search.").max(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { searchClinicCandidatesByText } = await import("@/lib/server/clinic-discovery.server");
    return searchClinicCandidatesByText(supabaseAdmin, { query: data.query });
  });

export const onboardClinicFromPlaceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        place: discoveredPlaceSchema,
        origin: z.string().trim().max(200).optional(),
        overridePhone: z.string().trim().max(40).optional(),
        overrideEmail: z.string().trim().max(254).optional(),
        crm: z
          .object({
            stage: z.enum([
              "new",
              "contacted",
              "demo_sent",
              "pilot_live",
              "paid",
              "not_interested",
            ]),
            notes: z.array(
              z.object({
                id: z.string(),
                text: z.string(),
                created_at: z.string(),
                source: z.enum(["typed", "voice"]).optional(),
              }),
            ),
            contact_name: z.string().optional(),
            last_contacted_at: z.string().optional(),
            next_follow_up: z.string().optional(),
          })
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { onboardClinicFromPlace } = await import("@/lib/server/clinic-discovery.server");
    return onboardClinicFromPlace(supabaseAdmin, {
      place: data.place as never,
      ownerUserId: context.userId,
      siteOrigin: data.origin,
      overridePhone: data.overridePhone,
      overrideEmail: data.overrideEmail,
      crm: data.crm as never,
    });
  });
