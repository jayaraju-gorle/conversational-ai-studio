import { CurrencySelect } from "@/components/CurrencySelect";
import { AdminActionBanner, AdminNotificationBell } from "@/components/AdminNotifications";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen, Building2, Home, Inbox, LogOut, Menu, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";
import { useSiteAdmin } from "@/hooks/use-site-admin";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth", search: { next: location.pathname } });
    return { user: data.session.user };
  },
  component: Layout,
});

function Layout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const { data: isAdmin = false } = useSiteAdmin(user.id);
  const { summary: notifications } = useAdminNotifications(isAdmin);
  const { data: hasBusinesses = false } = useQuery({
    queryKey: ["business-access", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clinics").select("id").limit(1);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const signOut = async () => {
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/auth" });
    } catch {
      toast.error("Couldn't sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };
  const navLinks = (onNavigate?: () => void, stacked = false) => {
    const base = stacked
      ? "flex items-center gap-2 rounded px-3 py-2.5 text-muted-foreground hover:text-foreground"
      : "flex items-center gap-1.5 rounded px-2.5 py-1 text-muted-foreground hover:text-foreground";
    const active = stacked
      ? "flex items-center gap-2 rounded px-3 py-2.5 bg-primary/12 font-semibold text-primary ring-1 ring-inset ring-primary/20"
      : "flex items-center gap-1.5 rounded px-2.5 py-1 bg-primary/12 font-semibold text-primary ring-1 ring-inset ring-primary/20";
    return (
      <>
        <Link
          to="/"
          onClick={onNavigate}
          className={base}
          activeOptions={{ exact: true }}
          activeProps={{ className: active }}
        >
          <Home className="h-3.5 w-3.5 shrink-0" /> Home
        </Link>
        <Link to="/playground" onClick={onNavigate} className={base} activeProps={{ className: active }}>
          Playground
        </Link>
        <Link to="/library" onClick={onNavigate} className={base} activeProps={{ className: active }}>
          <BookOpen className="h-3.5 w-3.5 shrink-0" /> Library
        </Link>
        {(isAdmin || hasBusinesses) && (
          <Link to="/businesses" onClick={onNavigate} className={base} activeProps={{ className: active }}>
            <Building2 className="h-3.5 w-3.5 shrink-0" /> Businesses
            {isAdmin && notifications.pendingPilotsCount > 0 && (
              <span
                title={`${notifications.pendingPilotsCount} pilot ${notifications.pendingPilotsCount === 1 ? "request" : "requests"} awaiting approval`}
                className="rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
              >
                {notifications.pendingPilotsCount}
              </span>
            )}
          </Link>
        )}
        {isAdmin && (
          <Link to="/leads" onClick={onNavigate} className={base} activeProps={{ className: active }}>
            <Inbox className="h-3.5 w-3.5 shrink-0" /> Assistant
            {notifications.newLeadsCount > 0 && (
              <span
                title={`${notifications.newLeadsCount} new ${notifications.newLeadsCount === 1 ? "lead" : "leads"} needing manual support`}
                className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground"
              >
                {notifications.newLeadsCount}
              </span>
            )}
          </Link>
        )}
      </>
    );
  };
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 shadow-xs backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <Link to="/" className="flex min-w-0 items-center gap-2 font-semibold" onClick={closeMenu}>
            <Logo className="h-6 w-6 shrink-0" />
            <span className="truncate">Conversational Flows Studio</span>
          </Link>
          <nav className="ml-4 hidden min-w-0 items-center gap-1 text-sm md:flex">{navLinks()}</nav>
          <div className="ml-auto hidden items-center gap-2.5 text-xs text-muted-foreground md:flex">
            {isAdmin && <AdminNotificationBell summary={notifications} />}
            <CurrencySelect />
            <span className="hidden max-w-52 truncate font-mono lg:inline" title={user.email ?? undefined}>{user.email}</span>
            <Button variant="ghost" size="sm" loading={signingOut} loadingLabel="Signing out…" onClick={signOut}
              className="flex items-center gap-1 rounded px-2 py-1 hover:bg-secondary hover:text-foreground">
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1 md:hidden">
            {isAdmin && <AdminNotificationBell summary={notifications} />}
            <button
              type="button"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="border-t border-border px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1 text-sm">{navLinks(closeMenu, true)}</nav>
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
              <CurrencySelect />
              <span className="truncate font-mono" title={user.email ?? undefined}>{user.email}</span>
              <Button variant="ghost" size="sm" loading={signingOut} loadingLabel="Signing out…" onClick={signOut}
                className="flex w-fit items-center gap-1 rounded px-2 py-1 hover:bg-secondary hover:text-foreground">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </Button>
            </div>
          </div>
        )}
      </header>
      {isAdmin && <AdminActionBanner summary={notifications} />}
      <Outlet />
    </div>
  );
}
