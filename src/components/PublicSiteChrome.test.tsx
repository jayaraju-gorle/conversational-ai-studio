import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

let mockPathname = "/";
let mockUser: { id: string; email?: string } | null = null;
let mockIsAdmin = false;
let mockNotificationSummary = {
  pendingPilots: [],
  newLeads: [],
  pendingPilotsCount: 0,
  newLeadsCount: 0,
  totalCount: 0,
};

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
  useAuth: () => ({ user: mockUser }),
}));

vi.mock("@/hooks/use-site-admin", () => ({
  useSiteAdmin: () => ({ data: mockIsAdmin }),
}));

vi.mock("@/hooks/use-admin-notifications", () => ({
  useAdminNotifications: () => ({ summary: mockNotificationSummary }),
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
    mockUser = null;
    mockIsAdmin = false;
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
    mockUser = null;
    mockIsAdmin = false;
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
    mockUser = null;
    mockIsAdmin = false;
    render(<PublicSiteHeader />);

    const roiLink = screen.getByRole("link", { name: "ROI Calculator" });
    expect(roiLink).toHaveAttribute("aria-current", "page");
    expect(roiLink.className).toContain("text-primary");
    expect(roiLink.className).toContain("bg-primary/12");
  });

  it("shows pending action count badge on Manage Businesses when logged in as super admin", () => {
    mockPathname = "/";
    mockUser = { id: "admin-1", email: "admin@studio.com" };
    mockIsAdmin = true;
    mockNotificationSummary = {
      pendingPilots: [],
      newLeads: [],
      pendingPilotsCount: 2,
      newLeadsCount: 3,
      totalCount: 5,
    };

    render(<PublicSiteHeader />);

    const badge = screen.getByLabelText(
      "Super admin notifications: 5 awaiting action (2 pilot requests awaiting approval, 3 new leads needing manual support)",
    );
    expect(badge).toHaveTextContent("5");

    mockUser = null;
    mockIsAdmin = false;
    mockNotificationSummary = {
      pendingPilots: [],
      newLeads: [],
      pendingPilotsCount: 0,
      newLeadsCount: 0,
      totalCount: 0,
    };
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
