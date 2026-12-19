import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...rest
  }: { children?: ReactNode; to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => unknown }) =>
    select({ location: { pathname: "/roi-calculator" } }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ clear: vi.fn() }),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: vi.fn() } },
}));

import { SimpleRoiLanding } from "@/components/integrations/SimpleRoiLanding";
import { readStoredRoiPilotContext, ROI_PILOT_CONTEXT_KEY } from "@/lib/pilot-setup";

describe("SimpleRoiLanding", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("shows a single lucrative monthly/annual recovery figure and a direct Start My Free Pilot CTA", () => {
    render(<SimpleRoiLanding />);

    expect(screen.getByTestId("simple-roi-monthly-profit")).toHaveTextContent("₹31,394");
    expect(screen.getByTestId("simple-roi-annual-profit")).toHaveTextContent("₹3,76,728 / year");
    expect(screen.getByTestId("simple-roi-multiple")).toHaveTextContent("20.5× return");
    expect(screen.getByTestId("simple-roi-visits")).toHaveTextContent("44 visits");
    expect(screen.getByTestId("simple-roi-cost")).toHaveTextContent("₹1,606");
    expect(screen.getByTestId("simple-roi-breakeven")).toHaveTextContent("3 visits");

    const cta = screen.getByRole("link", { name: /Start My Free Pilot/i });
    expect(cta).toHaveAttribute("href", "/start-pilot");

    // Stays ultra-simple: no FAQ accordion, comparison table, or embedded EMR form
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/Frequently asked questions/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Current Clinic Software/i)).not.toBeInTheDocument();
  });

  it("updates profit live on preset/slider changes and saves ROI context for /start-pilot", () => {
    render(<SimpleRoiLanding />);

    fireEvent.click(screen.getByRole("button", { name: /Derm \/ Aesthetic/i }));
    expect(screen.getByTestId("simple-roi-fee-value")).toHaveTextContent("₹1,200");
    expect(screen.getByTestId("simple-roi-monthly-profit")).toHaveTextContent("₹46,574");

    fireEvent.change(screen.getByLabelText(/Missed calls \/ month/i), {
      target: { value: "100" },
    });
    expect(screen.getByTestId("simple-roi-calls-value")).toHaveTextContent("100 calls");

    const cta = screen.getByRole("link", { name: /Start My Free Pilot/i });
    fireEvent.click(cta);

    expect(window.sessionStorage.getItem(ROI_PILOT_CONTEXT_KEY)).toBeTruthy();
    const stored = readStoredRoiPilotContext();
    expect(stored).not.toBeNull();
    expect(stored?.netMonthlyProfit).toBeGreaterThan(50000);
    expect(stored?.summary).toContain("ROI Calc:");
  });
});
