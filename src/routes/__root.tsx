import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { initAnalytics, META_PIXEL_ID, trackPageView } from "../lib/analytics";
import { Toaster } from "@/components/ui/sonner";
import { LoadingIndicator, RouteProgress } from "@/components/LoadingIndicator";
import { SiteAssistant } from "@/components/SiteAssistant";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "description",
        content:
          "Done-for-you 24/7 AI appointment assistant for clinics across phone, WhatsApp, website chat, and AI assistants (ChatGPT, Claude & Gemini).",
      },
      { name: "google-site-verification", content: "RLYvH5LDhzHwCQjqlfkS1HLyaxrnWerWSL8nOfEmDGA" },
      { property: "og:site_name", content: "Conversational Flows Studio" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://conversationalaistudio.online/og-image.jpg" },
      {
        property: "og:image:secure_url",
        content: "https://conversationalaistudio.online/og-image.jpg",
      },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content:
          "Conversational Flows Studio — 24/7 conversational doctor appointment booking across WhatsApp, phone, web & AI assistants",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://conversationalaistudio.online/og-image.jpg" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Space+Grotesk:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  pendingMs: 0,
  pendingMinMs: 0,
  pendingComponent: () => (
    <div className="flex min-h-screen items-center justify-center">
      <LoadingIndicator label="Opening studio…" />
    </div>
  ),
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {META_PIXEL_ID && (
          <noscript>
            <img
              height={1}
              width={1}
              style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        )}
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function isClinicPortalPath(pathname: string) {
  return pathname.startsWith("/portal/") || pathname === "/admin-portal";
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const embedded = useRouterState({
    select: (state) => state.location.pathname === "/embed/assistant",
  });
  // Hide the public Mirai sales bubble on clinic staff/admin portals.
  const clinicPortal = useRouterState({
    select: (state) => isClinicPortalPath(state.location.pathname),
  });

  useEffect(() => {
    initAnalytics();
    // gtag auto-tracks only the initial load; send a page view on each client-side navigation.
    const unsubscribe = router.subscribe("onResolved", ({ toLocation }) => {
      trackPageView(toLocation.pathname + toLocation.searchStr);
    });
    return unsubscribe;
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <RouteProgress />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {!embedded && !clinicPortal && <SiteAssistant />}
      <Toaster theme="light" position="top-center" richColors />
    </QueryClientProvider>
  );
}
