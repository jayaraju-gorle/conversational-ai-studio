import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const clinicId = z.string().uuid();

export const listBusinessAdmins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ clinicId }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admins, error } = await context.supabase.rpc("list_clinic_admins", {
      _clinic_id: data.clinicId,
    });
    if (error) throw new Error(error.message);
    return admins ?? [];
  });

export const assignBusinessAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        clinicId,
        email: z
          .string()
          .trim()
          .email()
          .max(254)
          .transform((email) => email.toLowerCase()),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("assign_clinic_admin", {
      _clinic_id: data.clinicId,
      _email: data.email,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeBusinessAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ clinicId, userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("remove_clinic_admin", {
      _clinic_id: data.clinicId,
      _user_id: data.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
