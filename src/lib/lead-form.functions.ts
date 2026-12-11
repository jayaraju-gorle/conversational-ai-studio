import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const LeadFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  businessType: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  message: z.string().trim().max(1000).optional().default(""),
  utmSummary: z.string().trim().max(300).optional().default(""),
  website: z.string().max(0).optional().default(""), // honeypot: must stay empty
});

/** Public homepage form: saves a setup lead and alerts the team. */
export const submitLeadForm = createServerFn({ method: "POST" })
  .validator((input: unknown) => LeadFormSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyNewLead } = await import("@/lib/server/flo.server");
    const baseInterest = data.message || `Custom AI assistant for: ${data.businessType}`;
    const lead = {
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      company: data.businessType,
      interest: data.utmSummary ? `${baseInterest} | ${data.utmSummary}` : baseInterest,
    };
    const { error } = await supabaseAdmin.from("leads").insert(lead);
    if (error) {
      console.error("lead form insert failed", error);
      throw new Error("Could not save your details. Please try again.");
    }
    await notifyNewLead({ ...lead, channel: "Website form" }).catch((e: unknown) => console.error("lead alert failed", e));
    return { ok: true };
  });

export const EMR_OPTIONS = [
  "Eka Care",
  "Practo Ray",
  "HealthPlix",
  "Other / Excel",
  "None",
] as const;

export const PilotRequestSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  clinicName: z.string().trim().min(1).max(160),
  cityArea: z.string().trim().min(1).max(120),
  mobileNumber: z.string().trim().min(7).max(40),
  currentSoftware: z.enum(EMR_OPTIONS),
  pilotStartDate: z.string().trim().max(32).optional().default(""),
  sourcePage: z.string().trim().max(80).optional().default("/integrations"),
  roiSummary: z.string().trim().max(300).optional().default(""),
  utmSummary: z.string().trim().max(300).optional().default(""),
  website: z.string().max(0).optional().default(""), // honeypot
});

/** Public integration/coexistence pilot request form: saves lead and notifies the team. */
export const submitPilotRequestForm = createServerFn({ method: "POST" })
  .validator((input: unknown) => PilotRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyNewLead } = await import("@/lib/server/flo.server");
    const digits = data.mobileNumber.replace(/\D/g, "");
    const contactEmail = `${digits || "clinic"}@pilot.conversationalaistudio.online`;
    const interestParts = [
      `2-Week Pilot Request (${data.sourcePage})`,
      `Current EMR: ${data.currentSoftware}`,
      `City/Area: ${data.cityArea}`,
      data.pilotStartDate ? `Preferred Start Date: ${data.pilotStartDate}` : null,
      data.roiSummary || null,
      data.utmSummary || null,
    ].filter(Boolean);
    const lead = {
      name: data.fullName,
      email: contactEmail,
      phone: data.mobileNumber,
      company: data.clinicName,
      interest: interestParts.join(" | "),
    };
    const { error } = await supabaseAdmin.from("leads").insert(lead);
    if (error) {
      console.error("pilot request insert failed", error);
      throw new Error("Could not save your request. Please try again.");
    }
    await notifyNewLead({ ...lead, channel: `Pilot form (${data.currentSoftware})` }).catch(
      (e: unknown) => console.error("pilot lead alert failed", e),
    );
    return { ok: true };
  });
