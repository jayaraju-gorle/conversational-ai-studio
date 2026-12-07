import { toClinicInput, clinicKnowledge, namedProfessionals } from "@/lib/clinic";
import { PUBLIC_CLINIC_KNOWLEDGE, PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
import { ASSISTANT_INSTRUCTIONS } from "@/lib/assistant-knowledge";

// This immutable identity is the regular public sample; other rows require an explicit TRY code or admin demo selection.
export { PUBLIC_SAMPLE_BUSINESS_ID } from "@/lib/public-clinic-demo";
type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
export async function publicAssistantInstructions(db: Db) {
  const { data, error } = await db
    .from("clinics")
    .select("name,phone,emergency_phone,email,address,map_url,hours,doctors,insurance,notes")
    .eq("id", PUBLIC_SAMPLE_BUSINESS_ID)
    .maybeSingle();
  if (error) throw new Error("Couldn't load the sample clinic settings.");
  if (!data) return ASSISTANT_INSTRUCTIONS;
  const clinic = toClinicInput(data);
  const details = clinicKnowledge({ ...clinic, name: clinic.name || "Aura Health Clinic" });
  const namedDocs = namedProfessionals(clinic.doctors);
  const doctorStep =
    namedDocs.length === 1
      ? `since this clinic has only one doctor (${namedDocs[0]!.name}), never ask which doctor they want and automatically book with ${namedDocs[0]!.name}; ask one question at a time for their name, preferred day/time (briefly stating the doctor's or clinic's available hours when asking), and phone number`
      : namedDocs.length === 0
        ? `never ask which doctor they want; ask one question at a time for their name, preferred day/time (briefly stating the clinic's available hours when asking), and phone number`
        : `ask one question at a time for their name, doctor (only if they haven't already chosen one or asked for a specialty with one matching doctor), preferred day/time (briefly stating the doctor's or clinic's available hours when asking), and phone number`;
  // Replace facts, not safety/setup rules; old conversation facts never override current settings.
  return ASSISTANT_INSTRUCTIONS.replace(
    PUBLIC_CLINIC_KNOWLEDGE,
    `${details}\nPUBLIC SAMPLE SAFETY: All these details are hypothetical, including any contact details or directions. Never claim a real medical booking; when a visitor asks to book a demo appointment, ${doctorStep} (on Website, always ask for their phone number before saving; on WhatsApp or Phone, use their known number unless they give another). Before calling request_appointment, check that the requested day and time are within the clinic's opening hours and the doctor's consulting hours; if they fall on a closed day or outside consulting hours, politely share the available hours and ask for another time instead of saving. Then call request_appointment once to log the simulated request in the demo portal. Disclose the fictional demo in the greeting, then speak naturally as the clinic's assistant without repeating "sample clinic". Keep brief demo context for fees and appointments, and label directions as an illustrative location, not a real clinic listing. Use save_lead only for consented business setup interest (name, business type, email and optional phone). Current sample settings override conflicting facts in earlier messages.`,
  );
}
