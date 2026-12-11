import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children?: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn(),
}));
vi.mock("@/lib/clinic-claim.functions", () => ({
  submitClinicClaimFn: vi.fn(),
}));

import { WebAgentStorefront } from "@/components/WebAgentStorefront";

describe("Website assistant demo page copy", () => {
  it("opens by explaining the website assistant product", () => {
    render(<WebAgentStorefront isDemoPreview />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "A 24/7 chat & voice assistant for your clinic's website.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/expandable bubble in the bottom-right corner of your clinic's website/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("What the website assistant does for your clinic"),
    ).toBeInTheDocument();
  });

  it("labels the interactive clinic as a fictional demonstration", () => {
    render(<WebAgentStorefront isDemoPreview />);

    expect(screen.getByText("Website assistant · Live sample clinic demo")).toBeInTheDocument();
    expect(
      screen.getByText(/fictional, built only for this live demonstration/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/fictional sample clinic used for this live demonstration/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Compassionate family care/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sample clinic storefront/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Claim this business/i })).not.toBeInTheDocument();
  });

  it("keeps real clinic pages on their own booking copy and shows Claim this business when unclaimed", () => {
    render(
      <WebAgentStorefront
        clinic={{ id: "c-1", name: "Hanvi Dental", shortCode: "HANVI", claimStatus: "unclaimed" }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Hanvi Dental — 24/7 appointment assistance.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/What the website assistant does/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Live sample clinic demo/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Claim this business/i })).toBeInTheDocument();
    expect(screen.queryByText("Verified Clinic")).not.toBeInTheDocument();
  });

  it("shows Verified Clinic badge and hides the claim prompt once a clinic is claimed", () => {
    render(
      <WebAgentStorefront
        clinic={{ id: "c-1", name: "Hanvi Dental", shortCode: "HANVI", claimStatus: "claimed" }}
      />,
    );

    expect(screen.getByText("Verified Clinic")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Claim this business/i })).not.toBeInTheDocument();
  });

  it("presents a downloadable booking QR code on real business booking pages", () => {
    render(<WebAgentStorefront clinic={{ name: "Hanvi Dental", shortCode: "HANVI" }} />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Scan QR code to initiate appointment booking",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTitle("Hanvi Dental appointment booking QR code")).toBeInTheDocument();
    expect(
      screen.getByText("conversationalaistudio.online/c/hanvi-dental-hanvi"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download QR \(PNG\)/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy booking link/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Booking QR" })).toHaveAttribute("href", "#booking-qr");
  });

  it("shows a sample booking QR section on the fictional demo preview", () => {
    render(<WebAgentStorefront isDemoPreview />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Scan QR code to initiate appointment booking",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Appointment booking QR code (Sample)")).toBeInTheDocument();
    expect(screen.getByText("conversationalaistudio.online/web-agent")).toBeInTheDocument();
  });
});
