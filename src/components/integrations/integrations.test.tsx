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
  it("computes the exact default omnichannel ROI metrics (₹750 fee, 70 calls + 105 WhatsApp = 175 enquiries)", () => {
    const roi = calculateClinicRoi({
      avgConsultationFee: 750,
      missedCallsPerMonth: 70,
      whatsappConversationsPerMonth: 105,
      bookingConversionPct: 25,
      avgCallMinutes: 2,
    });
    expect(roi).toMatchObject({
      avgConsultationFee: 750,
      missedCallsPerMonth: 70,
      whatsappConversationsPerMonth: 105,
      totalConversationsPerMonth: 175,
      phoneSharePct: 40,
      whatsappSharePct: 60,
      bookingConversionPct: 25,
      avgCallMinutes: 2,
      recoveredAppointments: 44,
      totalVoiceMinutes: 140,
      platformCost: 750,
      voiceRuntimeCost: 840,
      whatsappCost: 16,
      monthlyTechCost: 1606,
      grossRevenueProtected: 33000,
      annualRevenueProtected: 396000,
      netMonthlyProfit: 31394,
      annualNetProfit: 376728,
      roiPercentage: 1955,
      roiMultiple: 20.5,
      costPerPatient: 37,
      breakevenVisits: 3,
    });
    expect(formatRoiSummary(roi)).toContain("70 calls 2m + 105 WA");
    expect(formatRoiSummary(roi)).toContain("est_cost=₹1,606/mo");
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

  it("renders default 40/60 split (70/105) and updates phone, WhatsApp, cost, presets, and rebalance button in real time", () => {
    render(<InteractiveRoiCalculator />);

    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("175 enquiries");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 70 (40%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 105 (60%)");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,606 / mo");
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹840");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹16");
    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹33,000");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹31,394");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹37");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("3 consultations");
    expect(screen.getByTestId("roi-percentage")).toHaveTextContent(/1,955% ROI/);

    // Adjust WhatsApp conversations independently
    fireEvent.change(screen.getByLabelText(/WhatsApp conversations/i), {
      target: { value: "280" },
    });
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("350 enquiries");
    expect(screen.getByTestId("roi-whatsapp-cost")).toHaveTextContent("₹42");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,632 / mo");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 70 (20%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 280 (80%)");

    // Rebalance back to the typical 40/60 split while preserving total volume (350)
    fireEvent.click(screen.getByRole("button", { name: /Apply typical 40\/60 split/i }));
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("350 enquiries");
    expect(screen.getByTestId("roi-phone-count")).toHaveTextContent("140 calls");
    expect(screen.getByTestId("roi-whatsapp-count")).toHaveTextContent("210 chats");

    // Changing average call duration directly adjusts voice cost and total monthly cost
    fireEvent.click(screen.getByRole("button", { name: "3 min" }));
    expect(screen.getByTestId("roi-voice-cost")).toHaveTextContent("₹2,520");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹3,302 / mo");

    // Specialty quick presets apply specialty-specific Indian clinic channel splits
    fireEvent.click(screen.getByRole("button", { name: /General \/ Family/i }));
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("170 enquiries");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 90 (53%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 80 (47%)");
    expect(screen.getByTestId("roi-monthly-cost")).toHaveTextContent("₹1,842 / mo");

    fireEvent.click(screen.getByRole("button", { name: /Derm \/ Aesthetic/i }));
    expect(screen.getByTestId("roi-total-conversations")).toHaveTextContent("160 enquiries");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("Phone calls: 55 (34%)");
    expect(screen.getByTestId("roi-channel-split")).toHaveTextContent("WhatsApp: 105 (66%)");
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
        roiBannerText="Estimated ₹31,394/mo net recovery at ~₹1,606/mo."
      />,
    );

    expect(screen.getByTestId("pilot-roi-banner")).toHaveTextContent("₹31,394/mo");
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
