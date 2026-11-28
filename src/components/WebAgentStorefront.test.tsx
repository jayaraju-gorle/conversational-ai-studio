import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children?: ReactNode; to: string }) => <a href={to}>{children}</a>,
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
  });

  it("keeps real clinic pages on their own booking copy", () => {
    render(<WebAgentStorefront clinic={{ name: "Hanvi Dental", shortCode: "HANVI" }} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Hanvi Dental — 24/7 appointment assistance.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/What the website assistant does/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Live sample clinic demo/)).not.toBeInTheDocument();
  });
});
