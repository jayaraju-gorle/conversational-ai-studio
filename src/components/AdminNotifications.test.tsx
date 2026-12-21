import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  AdminActionBanner,
  AdminNotificationBell,
} from "@/components/AdminNotifications";
import {
  EMPTY_ADMIN_NOTIFICATIONS,
  formatNotificationsAriaLabel,
  type AdminNotificationsSummary,
} from "@/lib/admin-notifications";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    hash,
    search,
    ...rest
  }: {
    children?: ReactNode;
    to: string;
    hash?: string;
    search?: Record<string, string>;
  } & AnchorHTMLAttributes<HTMLAnchorElement>) => {
    const qs = search ? `?${new URLSearchParams(search).toString()}` : "";
    const href = `${to}${qs}${hash ? `#${hash}` : ""}`;
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  },
}));

const SAMPLE_SUMMARY: AdminNotificationsSummary = {
  pendingPilotsCount: 2,
  newLeadsCount: 1,
  totalCount: 3,
  pendingPilots: [
    {
      clinicId: "clinic-1",
      clinicName: "Lotus Dental Care",
      shortCode: "LOTUS",
      clinicPhone: "+91 9000011111",
      clinicAddress: "Kondapur, Hyderabad",
      pilot: {
        status: "pending_approval",
        submitted_by_name: "Dr. Priya",
        submitted_by_role: "Owner",
        submitted_by_email: "priya@lotusdental.in",
        submitted_by_phone: "+91 9000011111",
        submitted_at: "2026-12-20T10:00:00.000Z",
      },
    },
    {
      clinicId: "clinic-2",
      clinicName: "Pulse Heart Clinic",
      shortCode: "PULSE",
      clinicPhone: "+91 9000022222",
      clinicAddress: "Banjara Hills",
      pilot: {
        status: "pending_approval",
        submitted_by_name: "Dr. Ramesh",
        submitted_by_role: "Director",
        submitted_by_email: "ramesh@pulseheart.in",
        submitted_by_phone: "+91 9000022222",
        submitted_at: "2026-12-20T09:00:00.000Z",
      },
    },
  ],
  newLeads: [
    {
      id: "lead-1",
      name: "Ananya Sharma",
      email: "ananya@sharmaclinic.in",
      phone: "+91 9876543210",
      company: "Sharma Pediatrics",
      interest: "Need manual support for onboarding",
      status: "new",
      created_at: "2026-12-20T11:00:00.000Z",
    },
  ],
};

describe("AdminActionBanner", () => {
  it("renders nothing when there are no pending pilot requests or new leads", () => {
    const { container } = render(<AdminActionBanner summary={EMPTY_ADMIN_NOTIFICATIONS} />);
    expect(container.firstChild).toBeNull();
  });

  it("clearly surfaces both pilot requests and new leads with direct action links", () => {
    render(<AdminActionBanner summary={SAMPLE_SUMMARY} />);

    expect(screen.getByRole("region", { name: "Super admin pending actions" })).toBeInTheDocument();
    expect(screen.getByText(/Action required \(3\)/i)).toBeInTheDocument();

    const pilotLink = screen.getByRole("link", { name: /2 Pilot requests to approve/i });
    expect(pilotLink).toHaveAttribute("href", "/businesses#pending-pilots");

    const leadLink = screen.getByRole("link", {
      name: /1 New lead needing manual support/i,
    });
    expect(leadLink).toHaveAttribute("href", "/leads?tab=leads&type=lead&status=new");
  });
});

describe("AdminNotificationBell", () => {
  it("shows total badge count and opens structured popover split into pilot requests and manual-support leads", () => {
    render(<AdminNotificationBell summary={SAMPLE_SUMMARY} />);

    const trigger = screen.getByRole("button", {
      name: formatNotificationsAriaLabel(SAMPLE_SUMMARY),
    });
    expect(trigger).toHaveTextContent("3");

    fireEvent.click(trigger);

    expect(screen.getByText("Super Admin Action Queue")).toBeInTheDocument();
    expect(screen.getByText("Lotus Dental Care")).toBeInTheDocument();
    expect(screen.getByText("Pulse Heart Clinic")).toBeInTheDocument();
    expect(screen.getByText("Ananya Sharma · Sharma Pediatrics")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Review & approve/i })).toHaveAttribute(
      "href",
      "/businesses#pending-pilots",
    );
    expect(screen.getByRole("link", { name: /Open new leads queue/i })).toHaveAttribute(
      "href",
      "/leads?tab=leads&type=lead&status=new",
    );
  });

  it("shows caught-up state when there are zero pending actions", () => {
    render(<AdminNotificationBell summary={EMPTY_ADMIN_NOTIFICATIONS} />);

    const trigger = screen.getByRole("button", {
      name: "Super admin notifications: all caught up",
    });
    expect(trigger).not.toHaveTextContent("0");

    fireEvent.click(trigger);
    expect(screen.getByText("No pilot requests pending approval.")).toBeInTheDocument();
    expect(screen.getByText("No new leads awaiting manual support.")).toBeInTheDocument();
  });
});
