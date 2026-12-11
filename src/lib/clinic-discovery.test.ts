import { describe, expect, it } from "vitest";
import {
  buildClinicOutreachMessage,
  cleanClinicName,
  convertPlacesHours,
  extractPublicWebsiteHints,
  generateClinicShortCode,
  isQualifiedClinic,
  normalizeClinicWebsiteHost,
  normalizeWhatsAppDigits,
  placeToClinicInput,
} from "./clinic-discovery";

describe("clinic-discovery helpers", () => {
  it("converts Google Places periods into Monday..Sunday slots", () => {
    const hours = convertPlacesHours([
      { open: { day: 1, hour: 10, minute: 0 }, close: { day: 1, hour: 14, minute: 0 } },
      { open: { day: 1, hour: 17, minute: 0 }, close: { day: 1, hour: 20, minute: 30 } },
      { open: { day: 0, hour: 10, minute: 0 }, close: { day: 0, hour: 13, minute: 0 } },
    ]);
    const mon = hours.find((h) => h.day === "Monday");
    const tue = hours.find((h) => h.day === "Tuesday");
    const sun = hours.find((h) => h.day === "Sunday");
    expect(mon).toEqual({
      day: "Monday",
      open: true,
      slots: [
        { from: "10:00", to: "14:00" },
        { from: "17:00", to: "20:30" },
      ],
    });
    expect(tue?.open).toBe(false);
    expect(sun?.open).toBe(true);
  });

  it("generates unique uppercase short codes skipping generic stopwords", () => {
    const used = new Set(["SUNRISE"]);
    expect(generateClinicShortCode("Sunrise Dental Clinic Kondapur", used)).toBe("SUNRISE2");
    expect(generateClinicShortCode("Hanvi's Kondapur Dental Hospital", used)).toBe("HANVI");
  });

  it("normalizes Indian mobile numbers to E.164 digits for wa.me", () => {
    expect(normalizeWhatsAppDigits("098765 43210")).toBe("919876543210");
    expect(normalizeWhatsAppDigits("+91 99596 39696")).toBe("919959639696");
    expect(normalizeWhatsAppDigits("123")).toBeNull();
  });

  it("extracts doctor names, fee hints, email, and meta description from public website HTML", () => {
    const html = `<html><head><meta name="description" content="Advanced Gynaecology, Pregnancy Care and Paediatrics in Kondapur, Hyderabad."></head><body><h1>Welcome</h1><p>Consult Dr. Anika Rao and Dr. Rohan Mehta. Consultation fee ₹600. Email: care@anika-clinic.in (ignore dev@example.com).</p></body></html>`;
    const hints = extractPublicWebsiteHints(html);
    expect(hints.feeHint).toBe("₹600");
    expect(hints.email).toBe("care@anika-clinic.in");
    expect(hints.metaDescription).toContain("Pregnancy Care");
    expect(hints.doctors.map((d) => d.name)).toEqual(["Dr. Anika Rao", "Dr. Rohan Mehta"]);
  });

  it("builds ClinicInput and personalized WhatsApp outreach link", () => {
    const clinic = placeToClinicInput({
      id: "place-1",
      displayName: { text: "Lotus Dental Care" },
      formattedAddress: "Kondapur, Hyderabad",
      internationalPhoneNumber: "+91 98765 43210",
      rating: 4.9,
      userRatingCount: 120,
    });
    expect(clinic.name).toBe("Lotus Dental Care");
    const outreach = buildClinicOutreachMessage({
      clinicName: clinic.name,
      shortCode: "LOTUS",
    });
    expect(outreach.bookingUrl).toBe("https://conversationalaistudio.online/c/lotus-dental-care-lotus");
    expect(outreach.outreachHref(clinic.phone)).toContain("https://wa.me/919876543210?text=");
  });

  it("cleans keyword-stuffed clinic names and filters out noise/no-phone listings", () => {
    expect(
      cleanClinicName(
        "Dr. Sameer Khan-Consult With Best General Practitioner Doctor Near Me | 14+ Yrs. of Exp.",
      ),
    ).toBe("Dr. Sameer Khan");

    expect(
      isQualifiedClinic({
        id: "ok",
        displayName: { text: "Smile Dental Clinic" },
        internationalPhoneNumber: "+91 98765 43210",
        rating: 4.8,
        userRatingCount: 85,
      }),
    ).toBe(true);

    expect(
      isQualifiedClinic({
        id: "salon",
        displayName: { text: "La' Beige luxury salon" },
        internationalPhoneNumber: "+91 91210 03333",
        rating: 4.7,
        userRatingCount: 2000,
      }),
    ).toBe(false);

    expect(
      isQualifiedClinic({
        id: "nophone",
        displayName: { text: "Quiet Clinic" },
        rating: 4.9,
        userRatingCount: 50,
      }),
    ).toBe(false);
  });

  it("rejects diagnostic labs, large chains, hospitals, and high-volume corporate clinics while keeping independent clinics", () => {
    const base = {
      internationalPhoneNumber: "+91 98765 43210",
      rating: 4.6,
      userRatingCount: 120,
    };

    const rejected = [
      { id: "d1", displayName: { text: "MedPlus Diagnostics Gachibowli" }, ...base },
      {
        id: "d2",
        displayName: { text: "Vijaya Diagnostic Centre Madhapur - Pathology & Radiology Lab" },
        ...base,
      },
      { id: "d3", displayName: { text: "Tenet Diagnostics Centre - Gachibowli" }, ...base },
      { id: "d4", displayName: { text: "AARTHI SCANS & LABS" }, ...base },
      { id: "d5", displayName: { text: "Eugenix Hair Sciences" }, ...base },
      { id: "c1", displayName: { text: "Apollo Clinic Kondapur" }, ...base },
      { id: "c2", displayName: { text: "Clove Dental - Gachibowli" }, ...base },
      { id: "c3", displayName: { text: "FMS Dental Clinic" }, ...base },
      { id: "c4", displayName: { text: "Yashoda Hospitals Hi-Tech City" }, ...base },
      { id: "c5", displayName: { text: "Oliva Skin & Hair Clinic" }, ...base },
      { id: "c6", displayName: { text: "Dr. Batra's Homeopathy Clinic" }, ...base },
      {
        id: "t1",
        displayName: { text: "Prime Health Centre" },
        primaryType: "medical_lab",
        ...base,
      },
      {
        id: "t2",
        displayName: { text: "City Care Point" },
        primaryTypeDisplayName: { text: "Diagnostic center" },
        ...base,
      },
      {
        id: "t3",
        displayName: { text: "Metro Health Hub" },
        types: ["medical_clinic", "hospital"],
        ...base,
      },
      {
        id: "huge",
        displayName: { text: "Mega Multi Clinic" },
        ...base,
        userRatingCount: 2400,
      },
    ];

    for (const place of rejected) {
      expect(isQualifiedClinic(place), `Expected rejection for ${place.displayName.text}`).toBe(
        false,
      );
    }

    const accepted = [
      { id: "ok1", displayName: { text: "ARKA ENT CLINIC" }, primaryType: "medical_clinic", ...base },
      {
        id: "ok2",
        displayName: { text: "Best Smiles Dental Clinic - Kondapur" },
        primaryType: "dental_clinic",
        ...base,
      },
      { id: "ok3", displayName: { text: "Dr. Ananya Rao Pediatrics Clinic" }, primaryType: "doctor", ...base },
      { id: "ok4", displayName: { text: "Pradham Dental" }, primaryType: "dentist", ...base },
    ];

    for (const place of accepted) {
      expect(isQualifiedClinic(place), `Expected acceptance for ${place.displayName.text}`).toBe(
        true,
      );
    }

    expect(normalizeClinicWebsiteHost("https://www.hanvidental.com/contact")).toBe("hanvidental.com");
    expect(normalizeClinicWebsiteHost("https://www.practo.com/hyderabad/clinic/test")).toBeNull();
    expect(normalizeClinicWebsiteHost("https://instagram.com/smiledental")).toBeNull();
  });
});
