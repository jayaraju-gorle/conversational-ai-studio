import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aggregateClinicAppointments, type ClinicAppointmentStats } from "@/lib/business-crm";

export const getBusinessAppointmentStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, ClinicAppointmentStats>> => {
    const { data: visibleClinics, error: clinicsError } = await context.supabase
      .from("clinics")
      .select("id");
    if (clinicsError) throw new Error(clinicsError.message);

    const clinicIds = (visibleClinics ?? []).map((c) => c.id);
    if (!clinicIds.length) return {};

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: appointments, error: apptError } = await supabaseAdmin
      .from("clinic_appointment_requests")
      .select("clinic_id,created_at,status")
      .in("clinic_id", clinicIds)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (apptError) throw new Error(apptError.message);

    return aggregateClinicAppointments(appointments ?? []);
  });
