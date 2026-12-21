import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";
import { useAuth } from "@/hooks/use-auth";
import { useSiteAdmin } from "@/hooks/use-site-admin";
import { supabase } from "@/integrations/supabase/client";
import { formatNotificationsAriaLabel } from "@/lib/admin-notifications";
import { cn } from "@/lib/utils";

export type PublicNavSection =
  | "home"
  | "roi-calculator"
  | "integrations"
  | "web-agent"
  | "start-pilot";

const INTEGRATION_PATHS = new Set(["/integrations", "/eka-care", "/practo-ray", "/healthplix"]);

export function resolvePublicNavSection(
  pathname: string,
  explicitCurrent?: PublicNavSection,
): PublicNavSection | null {
  if (explicitCurrent) return explicitCurrent;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (normalized === "/") return "home";
  if (normalized === "/roi-calculator") return "roi-calculator";
  if (INTEGRATION_PATHS.has(normalized)) return "integrations";
  if (normalized === "/web-agent") return "web-agent";
  if (normalized === "/start-pilot") return "start-pilot";
  return null;
}

function AdminPortalBadge({ userId }: { userId: string }) {
  const { data: isAdmin = false } = useSiteAdmin(userId);
  const { summary } = useAdminNotifications(isAdmin);
  if (!isAdmin || summary.totalCount === 0) return null;
  const label = formatNotificationsAriaLabel(summary);
  const badgeText = summary.totalCount > 99 ? "99+" : String(summary.totalCount);
  return (
    <span
      title={label}
      aria-label={label}
      className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold leading-none text-destructive-foreground"
    >
      {badgeText}
    </span>
  );
}

export function PublicSiteHeader({
  current,
}: {
  current?: PublicNavSection;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const activeSection = resolvePublicNavSection(pathname, current);

  const navButtonClass = (section: PublicNavSection, visibilityClass?: string) =>
    cn(
      "min-h-10 px-2 transition-colors lg:px-3",
      visibilityClass,
      activeSection === section
        ? "bg-primary/12 font-semibold text-primary ring-1 ring-inset ring-primary/20 hover:bg-primary/15 hover:text-primary"
        : "text-muted-foreground hover:text-foreground",
    );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error("Couldn't sign out. Please try again.");
        return;
      }
      queryClient.clear();
      toast.success("Signed out");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 shadow-xs backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2 font-semibold">
          <Logo className="h-6 w-6 shrink-0" />
          <span className="truncate text-sm sm:text-base">Conversational Flows Studio</span>
        </Link>
        <nav aria-label="Primary" className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Button asChild variant="ghost" size="sm" className={navButtonClass("home", "hidden md:inline-flex")}>
            <Link to="/" aria-current={activeSection === "home" ? "page" : undefined}>
              Home
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className={navButtonClass("roi-calculator", "hidden sm:inline-flex px-2.5 sm:px-3")}>
            <Link
              to="/roi-calculator"
              aria-current={activeSection === "roi-calculator" ? "page" : undefined}
            >
              ROI Calculator
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className={navButtonClass("integrations", "hidden lg:inline-flex")}
          >
            <Link
              to="/integrations"
              aria-current={activeSection === "integrations" ? "page" : undefined}
            >
              Integrations
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className={navButtonClass("web-agent", "hidden md:inline-flex")}
          >
            <Link to="/web-agent" aria-current={activeSection === "web-agent" ? "page" : undefined}>
              Live demo
            </Link>
          </Button>
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden min-h-10 px-2.5 sm:inline-flex sm:px-3">
                <a href="/#contact-us">Contact us</a>
              </Button>
              <Button asChild variant="ghost" size="sm" className="min-h-10 px-2.5 sm:px-3">
                <Link to="/businesses">
                  <span className="sm:hidden">Businesses</span>
                  <span className="hidden sm:inline">Manage Businesses</span>
                  <AdminPortalBadge userId={user.id} />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10 px-2.5 sm:px-3"
                aria-label="Sign out"
                title="Sign out"
                loading={signingOut}
                onClick={() => void handleSignOut()}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden min-h-10 px-2.5 sm:inline-flex sm:px-3">
                <a href="/#contact-us">Contact us</a>
              </Button>
              <Button asChild variant="ghost" size="sm" className="min-h-10 px-2 sm:px-3">
                <Link to="/auth">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="min-h-10 px-3 sm:px-4">
                <Link
                  to="/start-pilot"
                  aria-current={activeSection === "start-pilot" ? "page" : undefined}
                >
                  Start my pilot
                </Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const FOOTER_LINKS = [
  { to: "/start-pilot", label: "Start my pilot — set up your clinic AI assistant & portal" },
  { to: "/roi-calculator", label: "Clinic Missed-Call ROI Calculator (INR)" },
  { to: "/clinics", label: "Clinics Discovery — browse onboarded clinics & book 24/7" },
  { to: "/integrations", label: "Clinic EMR integrations (Eka Care, Practo Ray & HealthPlix)" },
  { to: "/whatsapp-appointment-booking", label: "WhatsApp doctor appointment booking for clinics" },
  { to: "/web-agent", label: "Website doctor appointment booking — live demo" },
  { to: "/virtual-receptionist", label: "24/7 AI phone receptionist & appointment booking" },
  { to: "/ai-assistants", label: "AI doctor appointment booking (ChatGPT, Claude & Gemini)" },
] as const;

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/miraiclinicai",
    ariaLabel: "Follow Mirai on Facebook",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 12.07C22 6.48 17.52 2 12 2S2 6.48 2 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.9h-2.34V22c4.78-.75 8.43-4.91 8.43-9.93Z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/miraiclinicai/",
    ariaLabel: "Follow Mirai on Instagram",
    icon: (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
] as const;

export function PublicSiteFooter() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Couldn't sign out. Please try again.");
      return;
    }
    queryClient.clear();
    toast.success("Signed out");
  };

  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-28 pt-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Logo className="h-5 w-5" />
            <p className="text-sm font-medium">Conversational Flows Studio</p>
          </div>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            A 24/7 AI appointment assistant for clinics — on your phone line, WhatsApp, website, and
            AI assistants.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Link
              to="/start-pilot"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Start my pilot
            </Link>
            <a
              href="/#contact-us"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              Contact us
            </a>
            <Link
              to="/demo"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              Studio demo
            </Link>
            <Link
              to="/privacy"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              Privacy
            </Link>
            <Link
              to="/terms"
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              Terms
            </Link>
            <Link
              to={user ? "/businesses" : "/auth"}
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              {user ? "Manage Businesses" : "Sign in"}
            </Link>
            {user && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={social.ariaLabel}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card/60 px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {social.icon}
                <span>{social.name}</span>
              </a>
            ))}
          </div>
        </div>
        <nav aria-label="Solutions" className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Solutions
          </p>
          <ul className="mt-2">
            {FOOTER_LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
