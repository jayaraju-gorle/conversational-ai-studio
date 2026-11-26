import { z } from "zod";
import type { ClinicInput } from "@/lib/clinic";
import { parseClinicNotes } from "@/lib/clinic-form-helpers";

export const ALLOWED_AI_CHANNELS = [
  "ChatGPT",
  "Claude",
  "Gemini",
  "Grok",
  "Perplexity",
  "AI Assistant",
] as const;

export const PublicAppointmentInputSchema = z.object({
  patient_name: z.string().trim().min(1, "Patient name is required.").max(120),
  phone: z
    .string()
    .trim()
    .min(7, "A valid patient phone number is required.")
    .max(40)
    .refine(
      (v) => v.replace(/[^\d]/g, "").length >= 7,
      "Phone number must contain at least 7 digits.",
    ),
  doctor: z.string().trim().max(120).optional().default(""),
  preferred_time: z.string().trim().min(1, "Preferred day and time is required.").max(120),
  reason: z.string().trim().max(500).optional().default(""),
  source: z.string().trim().max(40).optional().default("AI Assistant"),
});

export type PublicAppointmentInput = z.infer<typeof PublicAppointmentInputSchema>;

export function normalizeAiChannel(source?: string): string {
  const clean = (source ?? "").trim().toLowerCase();
  if (clean.includes("chatgpt") || clean.includes("openai") || clean.includes("gpt"))
    return "ChatGPT";
  if (clean.includes("claude") || clean.includes("anthropic")) return "Claude";
  if (clean.includes("gemini") || clean.includes("google")) return "Gemini";
  if (clean.includes("grok") || clean.includes("xai")) return "Grok";
  if (clean.includes("perplexity")) return "Perplexity";
  return "AI Assistant";
}

export function buildClinicSlug(name: string, shortCode: string): string {
  const code = shortCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  const namePart = name
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!namePart) return code || "clinic";
  if (!code) return namePart;
  if (namePart === code || namePart.endsWith(`-${code}`)) return namePart;
  return `${namePart}-${code}`;
}

export function extractClinicCodeFromSlug(slugOrId: string): string {
  const trimmed = slugOrId.trim();
  if (!trimmed) return "";
  const parts = trimmed.split("-").filter(Boolean);
  return parts.length > 1 ? (parts[parts.length - 1] ?? trimmed) : trimmed;
}

export function buildClinicJsonLd(
  clinic: ClinicInput & { id: string; shortCode: string },
  pageUrl: string,
) {
  const { overview, faqs } = parseClinicNotes(clinic.notes);
  const isDental = /\bdental|dentist|orthodont|tooth|teeth\b/i.test(
    `${clinic.name} ${clinic.notes} ${clinic.doctors.map((d) => d.specialty).join(" ")}`,
  );

  const openingHoursSpecification = clinic.hours
    .filter((h) => h.open)
    .flatMap((h) =>
      h.slots.map((slot) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: `https://schema.org/${h.day}`,
        opens: slot.from,
        closes: slot.to,
      })),
    );

  const clinicNode: Record<string, unknown> = {
    "@type": isDental ? ["Dentist", "MedicalClinic"] : "MedicalClinic",
    "@id": `${pageUrl}#clinic`,
    name: clinic.name,
    url: pageUrl,
    description:
      overview ||
      `Book appointments, check doctor timings and fees, and chat 24/7 with ${clinic.name}.`,
    ...(clinic.phone ? { telephone: clinic.phone } : {}),
    ...(clinic.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: clinic.address,
            addressCountry: "IN",
          },
        }
      : {}),
    ...(clinic.map_url ? { hasMap: clinic.map_url } : {}),
    ...(openingHoursSpecification.length ? { openingHoursSpecification } : {}),
    ...(clinic.doctors.length
      ? {
          employee: clinic.doctors.map((doc) => ({
            "@type": "Physician",
            name: doc.name,
            ...(doc.specialty ? { medicalSpecialty: doc.specialty } : {}),
            ...(doc.fee
              ? {
                  priceRange: doc.fee,
                  description: [doc.specialty, doc.days, `Consultation fee: ${doc.fee}`]
                    .filter(Boolean)
                    .join(" · "),
                }
              : {}),
          })),
        }
      : {}),
    potentialAction: {
      "@type": "ReserveAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: pageUrl,
        inLanguage: "en",
        actionPlatform: [
          "https://schema.org/DesktopWebPlatform",
          "https://schema.org/MobileWebPlatform",
        ],
      },
      result: {
        "@type": "Reservation",
        name: `Appointment at ${clinic.name}`,
      },
    },
  };

  const graph: Record<string, unknown>[] = [clinicNode];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faqs
        .filter((f) => f.question.trim() && f.answer.trim())
        .map((f) => ({
          "@type": "Question",
          name: f.question.trim(),
          acceptedAnswer: {
            "@type": "Answer",
            text: f.answer.trim(),
          },
        })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function buildOpenApiSpec(origin: string) {
  const base = origin.replace(/\/+$/, "");
  return {
    openapi: "3.1.0",
    info: {
      title: "Conversational Flows Studio — Clinic Appointment Booking API",
      version: "1.0.0",
      description:
        "Search clinics, inspect doctors, consultation fees, opening hours, FAQs, and book appointment requests directly into the clinic's staff portal.",
      termsOfService: `${base}/terms`,
      contact: {
        name: "Conversational Flows Studio",
        url: base,
      },
    },
    servers: [{ url: base }],
    paths: {
      "/api/public/clinics": {
        get: {
          operationId: "searchClinics",
          summary: "Search available clinics by name, city, area, or specialty",
          parameters: [
            {
              name: "q",
              in: "query",
              required: false,
              description:
                "Optional search term such as clinic name, locality, city, or treatment.",
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "List of matching clinics",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      clinics: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            id: { type: "string" },
                            short_code: { type: "string" },
                            name: { type: "string" },
                            phone: { type: "string" },
                            address: { type: "string" },
                            booking_url: { type: "string" },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/public/clinics/{id}": {
        get: {
          operationId: "getClinicDetails",
          summary:
            "Get full clinic details: doctors, consultation fees, hours, address, Google Maps link, and FAQs",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "Clinic UUID or short code (e.g. HANVI or AURA).",
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "Clinic details",
              content: { "application/json": { schema: { type: "object" } } },
            },
            "404": { description: "Clinic not found" },
          },
        },
      },
      "/api/public/clinics/{id}/appointments": {
        post: {
          operationId: "bookClinicAppointment",
          summary:
            "Submit an appointment request for a clinic (staff will confirm with the patient)",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "Clinic UUID or short code (e.g. HANVI or AURA).",
              schema: { type: "string" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["patient_name", "phone", "preferred_time"],
                  properties: {
                    patient_name: { type: "string", description: "Patient full name" },
                    phone: {
                      type: "string",
                      description: "Patient phone number with country code",
                    },
                    doctor: {
                      type: "string",
                      description: "Requested doctor or specialty (optional)",
                    },
                    preferred_time: {
                      type: "string",
                      description: "Preferred day and time within clinic opening hours",
                    },
                    reason: { type: "string", description: "Reason for visit (optional)" },
                    source: {
                      type: "string",
                      description: "AI assistant name (e.g. ChatGPT, Claude, Gemini, Grok)",
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Appointment request saved to the clinic portal",
              content: { "application/json": { schema: { type: "object" } } },
            },
            "400": { description: "Validation error" },
            "404": { description: "Clinic not found" },
          },
        },
      },
    },
  };
}
