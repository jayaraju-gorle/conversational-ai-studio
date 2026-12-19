import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

let mockPathname = "/";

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
    select({ location: { pathname: mockPathname } }),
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

import {
  PublicSiteFooter,
  PublicSiteHeader,
  resolvePublicNavSection,
} from "@/components/PublicSiteChrome";

describe("resolvePublicNavSection", () => {
  it("maps public routes and integration subpages to their nav section", () => {
    expect(resolvePublicNavSection("/")).toBe("home");
    expect(resolvePublicNavSection("/roi-calculator")).toBe("roi-calculator");
    expect(resolvePublicNavSection("/roi-calculator/")).toBe("roi-calculator");
    expect(resolvePublicNavSection("/integrations")).toBe("integrations");
    expect(resolvePublicNavSection("/eka-care")).toBe("integrations");
    expect(resolvePublicNavSection("/practo-ray")).toBe("integrations");
    expect(resolvePublicNavSection("/healthplix")).toBe("integrations");
    expect(resolvePublicNavSection("/web-agent")).toBe("web-agent");
    expect(resolvePublicNavSection("/start-pilot")).toBe("start-pilot");
    expect(resolvePublicNavSection("/privacy")).toBeNull();
  });

  it("respects an explicit current override", () => {
    expect(resolvePublicNavSection("/privacy", "integrations")).toBe("integrations");
  });
});

describe("PublicSiteHeader", () => {
  it("renders a sticky header with Start my pilot and Contact us links and highlights Home on /", () => {
    mockPathname = "/";
    render(<PublicSiteHeader />);

    const header = screen.getByRole("banner");
    expect(header.className).toContain("sticky");
    expect(header.className).toContain("top-0");

    const homeLink = screen.getByRole("link", { name: "Home" });
    const integrationsLink = screen.getByRole("link", { name: "Integrations" });
    const startPilotLink = screen.getByRole("link", { name: "Start my pilot" });
    const contactLink = screen.getByRole("link", { name: "Contact us" });

    expect(homeLink).toHaveAttribute("aria-current", "page");
    expect(homeLink.className).toContain("text-primary");
    expect(homeLink.className).toContain("bg-primary/12");

    expect(integrationsLink).not.toHaveAttribute("aria-current");
    expect(integrationsLink.className).not.toContain("bg-primary/12");

    expect(startPilotLink).toHaveAttribute("href", "/start-pilot");
    expect(contactLink).toHaveAttribute("href", "/#contact-us");
  });

  it("highlights Integrations when visiting /integrations or EMR coexistence guides", () => {
    mockPathname = "/eka-care";
    render(<PublicSiteHeader />);

    const homeLink = screen.getByRole("link", { name: "Home" });
    const integrationsLink = screen.getByRole("link", { name: "Integrations" });

    expect(integrationsLink).toHaveAttribute("aria-current", "page");
    expect(integrationsLink.className).toContain("text-primary");
    expect(integrationsLink.className).toContain("bg-primary/12");

    expect(homeLink).not.toHaveAttribute("aria-current");
  });

  it("highlights ROI Calculator when visiting /roi-calculator", () => {
    mockPathname = "/roi-calculator";
    render(<PublicSiteHeader />);

    const roiLink = screen.getByRole("link", { name: "ROI Calculator" });
    expect(roiLink).toHaveAttribute("aria-current", "page");
    expect(roiLink.className).toContain("text-primary");
    expect(roiLink.className).toContain("bg-primary/12");
  });
});

describe("PublicSiteFooter", () => {
  it("renders Facebook and Instagram links in the footer", () => {
    render(<PublicSiteFooter />);

    const fbLink = screen.getByRole("link", { name: "Follow Mirai on Facebook" });
    const igLink = screen.getByRole("link", { name: "Follow Mirai on Instagram" });

    expect(fbLink).toHaveAttribute("href", "https://www.facebook.com/miraiclinicai");
    expect(fbLink).toHaveAttribute("target", "_blank");
    expect(fbLink).toHaveAttribute("rel", "noopener noreferrer");

    expect(igLink).toHaveAttribute("href", "https://www.instagram.com/miraiclinicai/");
    expect(igLink).toHaveAttribute("target", "_blank");
    expect(igLink).toHaveAttribute("rel", "noopener noreferrer");
  });
});
