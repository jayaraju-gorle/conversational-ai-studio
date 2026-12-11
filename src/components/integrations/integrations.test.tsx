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
  it("computes the exact default omnichannel ROI metrics (₹750 fee, 75 calls + 100 WhatsApp = 175 enquiries)", () => {
    const roi = calculateClinicRoi({
      avgConsultationFee: 750,
      missedCallsPerMonth: 75,
      whatsappConversationsPerMonth: 100,
      bookingConversionPct: 25,
      avgCallMinutes: 2,
    });
    expect(roi).toMatchObject({
      avgConsultationFee: 750,
      missedCallsPerMonth: 75,
      whatsappConversationsPerMonth: 100,
      totalConversationsPerMonth: 175,
      phoneSharePct: 43,
      whatsappSharePct: 57,
      bookingConversionPct: 25,
      avgCallMinutes: 2,
      recoveredAppointments: 44,
      totalVoiceMinutes: 150,
      platformCost: 750,
      voiceRuntimeCost: 900,
      whatsappCost: 15,
      monthlyTechCost: 1665,
      grossRevenueProtected: 33000,
      annualRevenueProtected: 396000,
      netMonthlyProfit: 31335,
      annualNetProfit: 376020,
      roiPercentage: 1882,
      roiMultiple: 19.8,
      costPerPatient: 38,
      breakevenVisits: 3,
    });
    expect(formatRoiSummary(roi)).toContain("75 calls 2m + 100 WA");
    expect(formatRoiSummary(roi)).toContain("est_cost=₹1,665/mo");
  });

  it("dynamically recalculates monthly cost across phone calls, WhatsApp chats, and call duration", () => {
    const phoneOnly = calculateClinicRoi({
      avgConsultationFee: 500,
      missedCallsPerMonth: 30,
      whatsappConversationsPerMonth: 0,
      bookingConversionPct: 30,
      avgCallMinutes: 1.5,
    });
    expect(phoneOnly.voiceRuntimeCost).toBe(270);
    expect(phoneOnly.whatsappCost).toBe(0);
    expect(phoneOnly.monthlyTechCost).toBe(1020);
    expect(phoneOnly.phoneSharePct).toBe(100);
    expect(phoneOnly.whatsappSharePct).toBe(0);

    const highVolume = calculateClinicRoi({
      avgConsultationFee: 1000,
      missedCallsPerMonth: 150,
      whatsappConversationsPerMonth: 200,
      bookingConversionPct: 30,
      avgCallMinutes: 2,
    });
    expect(highVolume.totalConversationsPerMonth).toBe(350);
    expect(highVolume.recoveredAppointments).toBe(105);
    expect(highVolume.voiceRuntimeCost).toBe(1800);
    expect(highVolume.whatsappCost).toBe(30);
    expect(highVolume.monthlyTechCost).toBe(2580);
    expect(highVolume.netMonthlyProfit).toBe(102420);
  });

  it("renders default 75/100 split and updates phone, WhatsApp, cost, and typical split button in real time", () => {
    render(<InteractiveRoiCalculator />);

    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("175 enquiries");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 75 (43%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 100 (57%)");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,665 / mo");
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹900");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹15");
    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹33,000");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹31,335");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹38");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("3 consultations");
    expect(screen.getByTestId("roi-percentage")).toHaveTextContent(/1,882% ROI/);

    // Adjust WhatsApp conversations independently
    fireEvent.change(screen.getByLabelText(/WhatsApp conversations/i), {
      target: { value: "300" },
    });
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("375 enquiries");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹45");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,695 / mo");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 75 (20%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 300 (80%)");

    // Rebalance back to the typical ~43/57 split while preserving total volume (375)
    fireEvent.click(screen.getByRole("button", { name: /Apply typical 43\/57 split/i }));
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("375 enquiries");
    expect(screen.getByTestId("roi-phone-count")).toHaveTextContent("160 calls");
    expect(screen.getByTestId("roi-whatsapp-count")).toHaveTextContent("215 chats");

    // Changing average call duration directly adjusts voice cost and total monthly cost
    fireEvent.click(screen.getByRole("button", { name: "3 min" }));
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹2,880");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹3,662 / mo");

    // Specialty quick preset updates fee, calls, WhatsApp & cost immediately
    fireEvent.click(screen.getByRole("button", { name: /General \/ Family/i }));
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("200 enquiries");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,787 / mo");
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
        roiBannerText="Estimated ₹31,335/mo net recovery at ~₹1,665/mo."
      />,
    );

    expect(screen.getByTestId("pilot-roi-banner")).toHaveTextContent("₹31,335/mo");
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
