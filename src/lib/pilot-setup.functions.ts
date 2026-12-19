import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertSiteAdmin(
  supabase: {
    rpc: (
      fn: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: unknown }>;
  },
  userId: string,
) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) {
    throw new Error("Super admin access is required.");
  }
}

const PilotClinicSchema = z.object({
  name: z.string().trim().min(2, "Please enter your clinic or business name.").max(160),
  phone: z.string().trim().min(7, "Please enter a valid clinic phone number.").max(40),
  emergency_phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().max(160).optional().default(""),
  address: z.string().trim().min(3, "Please enter your clinic address or locality.").max(400),
  map_url: z.string().trim().max(400).optional().default(""),
  hours: z
    .array(
      z.object({
        day: z.string(),
        open: z.boolean(),
        slots: z.array(z.object({ from: z.string(), to: z.string() })).min(1),
      }),
    )
    .length(7),
  doctors: z
    .array(
      z.object({
        name: z.string().max(120),
        specialty: z.string().max(200),
        days: z.string().max(160),
        fee: z.string().max(40),
      }),
    )
    .min(1),
  insurance: z.string().max(1000).optional().default(""),
  notes: z.string().max(4000).optional().default(""),
});

export const SubmitPilotSetupSchema = z.object({
  contactName: z.string().trim().min(2, "Please enter your name.").max(120),
  contactRole: z.string().trim().min(1).max(80).optional().default("Owner / Doctor"),
  contactEmail: z.string().trim().email("Please enter a valid email address.").max(254),
  contactPhone: z.string().trim().max(40).optional().default(""),
  clinic: PilotClinicSchema,
  submittedByUserId: z.string().uuid().optional(),
  utmSummary: z.string().trim().max(300).optional().default(""),
  origin: z.string().trim().max(200).optional(),
  website: z.string().max(0).optional().default(""), // honeypot
});

export const submitPilotSetupFn = createServerFn({ method: "POST" })
  .inputValidator((d) => SubmitPilotSetupSchema.parse(d))
  .handler(async ({ data }) => {
    if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      throw new Error("Pilot setup is temporarily unavailable. Please contact us instead.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { submitPilotSetup } = await import("@/lib/server/pilot-setup.server");
    return submitPilotSetup(supabaseAdmin, {
      contactName: data.contactName,
      contactRole: data.contactRole,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      clinic: data.clinic,
      submittedByUserId: data.submittedByUserId,
      utmSummary: data.utmSummary,
      siteOrigin: data.origin,
    });
  });

export const approvePilotSetupFn = createServerFn({ method: "POST" })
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
    const { approvePilotSetup } = await import("@/lib/server/pilot-setup.server");
    const reviewerLabel =
      typeof context.claims?.["email"] === "string" && context.claims["email"].trim()
        ? context.claims["email"].trim()
        : "Super Admin";
    return approvePilotSetup(supabaseAdmin, {
      clinicId: data.clinicId,
      reviewerLabel,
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

export const rejectPilotSetupFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        clinicId: z.string().uuid(),
        reason: z.string().trim().max(400).optional(),
        origin: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { rejectPilotSetup } = await import("@/lib/server/pilot-setup.server");
    const reviewerLabel =
      typeof context.claims?.["email"] === "string" && context.claims["email"].trim()
        ? context.claims["email"].trim()
        : "Super Admin";
    return rejectPilotSetup(supabaseAdmin, {
      clinicId: data.clinicId,
      reviewerLabel,
      reason: data.reason,
      siteOrigin: data.origin,
    });
  });
