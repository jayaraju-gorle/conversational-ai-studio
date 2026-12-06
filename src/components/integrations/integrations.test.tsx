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
  InteractiveRoiCalculator,
} from "@/components/integrations/InteractiveRoiCalculator";
import { OmnichannelGrid } from "@/components/integrations/OmnichannelGrid";
import {
  AeoFaqAccordion,
  buildIntegrationJsonLdScripts,
} from "@/components/integrations/AeoFaqAccordion";
import { ContactRequestForm } from "@/components/integrations/ContactRequestForm";

describe("InteractiveRoiCalculator", () => {
  it("computes the exact default ROI metrics (₹750 fee, 37 appointments)", () => {
    const roi = calculateClinicRoi(750, 37);
    expect(roi).toEqual({
      avgConsultationFee: 750,
      recoveredAppointments: 37,
      monthlyTechCost: 1605,
      grossRevenueProtected: 27750,
      netMonthlyProfit: 26145,
      roiPercentage: 1629,
      costPerPatient: 43,
      breakevenVisits: 3,
    });
  });

  it("renders default values and updates calculations in real time when sliders move", () => {
    render(<InteractiveRoiCalculator />);

    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹27,750");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹26,145");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹43");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("3 consultations");
    expect(screen.getByText(/1,629% ROI/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Average consultation fee/i), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByLabelText(/Recovered appointments/i), {
      target: { value: "50" },
    });

    expect(screen.getByTestId("roi-gross-revenue")).toHaveTextContent("₹50,000");
    expect(screen.getByTestId("roi-net-profit")).toHaveTextContent("₹48,395");
    expect(screen.getByTestId("roi-cost-per-patient")).toHaveTextContent("₹32");
    expect(screen.getByTestId("roi-breakeven")).toHaveTextContent("2 consultations");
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

  it("emits SoftwareApplication + FAQPage JSON-LD and renders microdata FAQs", () => {
    const faqs = [
      { question: "Does Mirai replace Eka Care?", answer: "No, Mirai complements Eka Care." },
    ];
    const scripts = buildIntegrationJsonLdScripts(faqs);
    expect(scripts).toHaveLength(2);
    expect(JSON.parse(scripts[0]!.children)).toMatchObject({
      "@type": "SoftwareApplication",
      name: "Mirai AI Clinic Assistant",
      applicationCategory: "HealthApplication",
      operatingSystem: "Web, Phone, WhatsApp",
    });
    expect(JSON.parse(scripts[1]!.children)).toMatchObject({
      "@type": "FAQPage",
    });

    render(<AeoFaqAccordion items={faqs} />);
    expect(screen.getByText("Does Mirai replace Eka Care?")).toBeInTheDocument();
    expect(screen.getByText("No, Mirai complements Eka Care.")).toBeInTheDocument();
  });

  it("renders all required pilot form fields and trust badges", () => {
    render(<ContactRequestForm defaultSoftware="HealthPlix" sourcePage="/healthplix" />);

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
