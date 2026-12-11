import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children?: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

vi.mock("@/lib/lead-form.functions", () => ({
  EMR_OPTIONS: ["Eka Care", "Practo Ray", "HealthPlix", "Other / Excel", "None"] as const,
  submitPilotRequestForm: vi.fn().mockResolvedValue({ ok: true }),
}));

import {
  calculateClinicRoi,
  formatRoiSummary,
  InteractiveRoiCalculator,
} from "@/components/integrations/InteractiveRoiCalculator";
import { OmnichannelGrid } from "@/components/integrations/OmnichannelGrid";
import {
  AeoFaqAccordion,
  buildIntegrationJsonLdScripts,
} from "@/components/integrations/AeoFaqAccordion";
import { ContactRequestForm } from "@/components/integrations/ContactRequestForm";

describe("InteractiveRoiCalculator", () => {
  it("computes the exact default ROI metrics (₹750 fee, 70 missed calls, 53% conv, 2 min)", () => {
    const roi = calculateClinicRoi({
      avgConsultationFee: 750,
      missedCallsPerMonth: 70,
      bookingConversionPct: 53,
      avgCallMinutes: 2,
    });
    expect(roi).toMatchObject({
      avgConsultationFee: 750,
      missedCallsPerMonth: 70,
      bookingConversionPct: 53,
      avgCallMinutes: 2,
      recoveredAppointments: 37,
      totalVoiceMinutes: 140,
      platformCost: 750,
      voiceRuntimeCost: 840,
      whatsappCost: 15,
      monthlyTechCost: 1605,
      grossRevenueProtected: 27750,
      annualRevenueProtected: 333000,
      netMonthlyProfit: 26145,
      annualNetProfit: 313740,
      roiPercentage: 1629,
      roiMultiple: 17.3,
      costPerPatient: 43,
      breakevenVisits: 3,
    });
    expect(formatRoiSummary(roi)).toContain("est_cost=₹1,605/mo");
  });

  it("dynamically recalculates monthly tech cost when missed calls or call duration change", () => {
    const lowVolume = calculateClinicRoi({
      avgConsultationFee: 500,
      missedCallsPerMonth: 30,
      bookingConversionPct: 50,
      avgCallMinutes: 1.5,
    });
    expect(lowVolume.voiceRuntimeCost).toBe(270);
    expect(lowVolume.whatsappCost).toBe(6);
    expect(lowVolume.monthlyTechCost).toBe(1026);

    const highVolume = calculateClinicRoi({
      avgConsultationFee: 1000,
      missedCallsPerMonth: 150,
      bookingConversionPct: 50,
      avgCallMinutes: 2,
    });
    expect(highVolume.recoveredAppointments).toBe(75);
    expect(highVolume.voiceRuntimeCost).toBe(1800);
    expect(highVolume.whatsappCost).toBe(32);
    expect(highVolume.monthlyTechCost).toBe(2582);
    expect(highVolume.netMonthlyProfit).toBe(72418);
  });

  it("renders default values and updates both revenue and monthly cost in real time", () => {
    render(<InteractiveRoiCalculator />);

    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,605 / mo");
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹840");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹15");
    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹27,750");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹26,145");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹43");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("3 consultations");
    expect(screen.getByTestId("roi-percentage")).toHaveTextContent(/1,629% ROI/);

    fireEvent.change(screen.getByLabelText(/Average consultation fee/i), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByLabelText(/Missed calls & enquiries/i), {
      target: { value: "150" },
    });
    fireEvent.change(screen.getByLabelText(/Calls converting to booked visits/i), {
      target: { value: "50" },
    });

    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹2,582 / mo");
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹1,800");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹32");
    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹75,000");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹72,418");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹34");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("3 consultations");

    // Changing average call duration directly adjusts voice cost and total monthly cost
    fireEvent.click(screen.getByRole("button", { name: "3 min" }));
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹2,700");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹3,482 / mo");

    // Specialty quick preset updates sliders & cost immediately
    fireEvent.click(screen.getByRole("button", { name: /General \/ Family/i }));
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,727 / mo");
  });
});

describe("OmnichannelGrid, AeoFaqAccordion, and ContactRequestForm", () => {
  it("displays all 4 public demo touchpoints without exposing personal contacts", () => {
    render(<OmnichannelGrid />);

    expect(screen.getByText(/Inbound Phone Line/i)).toBeInTheDocument();
    expect(screen.getByText(/\+91 7965861525/)).toBeInTheDocument();
    expect(screen.getByText(/\+91 6302392274/)).toBeInTheDocument();
    expect(screen.getByText(/TRY AURA/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open web simulator/i })).toHaveAttribute(
      "href",
      "/web-agent",
    );
    expect(screen.getByText(/AI Assistant Discovery/i)).toBeInTheDocument();
  });

  it("emits SoftwareApplication + FAQPage + WebApplication + HowTo + BreadcrumbList JSON-LD", () => {
    const faqs = [
      { question: "Does Mirai replace Eka Care?", answer: "No, Mirai complements Eka Care." },
    ];
    const scripts = buildIntegrationJsonLdScripts(faqs, {
      pageUrl: "https://conversationalaistudio.online/roi-calculator",
      includeCalculatorApp: true,
      breadcrumbs: [
        { name: "Home", url: "https://conversationalaistudio.online/" },
        { name: "ROI Calculator", url: "https://conversationalaistudio.online/roi-calculator" },
      ],
      howTo: {
        name: "How to recover missed calls",
        description: "Three simple steps",
        steps: [{ name: "Forward calls", text: "Enable conditional forwarding." }],
      },
    });
    expect(scripts).toHaveLength(5);
    expect(JSON.parse(scripts[0]!.children)).toMatchObject({
      "@type": "SoftwareApplication",
      name: "Mirai AI Clinic Assistant",
      applicationCategory: "HealthApplication",
      operatingSystem: "Web, Phone, WhatsApp",
    });
    expect(JSON.parse(scripts[1]!.children)).toMatchObject({ "@type": "FAQPage" });
    expect(JSON.parse(scripts[2]!.children)).toMatchObject({
      "@type": "WebApplication",
      isAccessibleForFree: true,
    });
    expect(JSON.parse(scripts[3]!.children)).toMatchObject({ "@type": "HowTo" });
    expect(JSON.parse(scripts[4]!.children)).toMatchObject({ "@type": "BreadcrumbList" });

    render(<AeoFaqAccordion items={faqs} />);
    expect(screen.getByText("Does Mirai replace Eka Care?")).toBeInTheDocument();
    expect(screen.getByText("No, Mirai complements Eka Care.")).toBeInTheDocument();
  });

  it("renders all required pilot form fields, ROI summary banner, and trust badges", () => {
    render(
      <ContactRequestForm
        defaultSoftware="HealthPlix"
        sourcePage="/healthplix"
        roiBannerText="Estimated ₹26,145/mo net recovery at ~₹1,605/mo."
      />,
    );

    expect(screen.getByTestId("pilot-roi-banner")).toHaveTextContent("₹26,145/mo");
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Clinic \/ Hospital Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/City \/ Area/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mobile Number \/ WhatsApp/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Current Clinic Software \/ EMR/i)).toHaveValue("HealthPlix");
    expect(screen.getByLabelText(/Preferred Pilot Start Date/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Request Free 2-Week Pilot & Setup Guide/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Zero setup fees • No change to existing clinic numbers • Cancel anytime/),
    ).toBeInTheDocument();
  });
});
