import { createFileRoute, redirect, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { consentOAuth, consentRedirect, scopeLabel } from "@/lib/oauth-consent";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "",
  }),
  head: () => ({ meta: [
    { title: "Connect an assistant — Conversational AI Flows Studio" },
    { name: "description", content: "Review an assistant connection to your saved Playground sessions." },
    { property: "og:title", content: "Connect an assistant — Conversational AI Flows Studio" },
    { property: "og:description", content: "Review an assistant connection to your saved Playground sessions." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("This connection request is missing its authorization ID. Start again from your assistant.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error("Couldn't check your account. Please try again.");
    return { consentSignedIn: Boolean(data.session), consentLoginNext: location.pathname + location.searchStr + location.hash };
  },
  loaderDeps: ({ search }) => ({ authorization_id: search.authorization_id }),
  loader: async ({ deps, context }) => {
    // Defer signed-out navigation until the first client commit, avoiding a
    // pre-hydration redirect from this client-only page to the SSR auth page.
    if (!context.consentSignedIn) return { details: null, email: "", loginNext: context.consentLoginNext };
    const { data, error } = await consentOAuth().getAuthorizationDetails(deps.authorization_id);
    if (error) throw new Error("This connection request may have expired or could not be loaded. Start again from your assistant.");
    const immediate = consentRedirect(data);
    if (immediate && !data?.client) throw redirect({ href: immediate });
    if (!data?.client) throw new Error("This connection request is invalid. Start again from your assistant.");
    const { data: account, error: accountError } = await supabase.auth.getUser();
    if (accountError || !account.user) throw new Error("Your sign-in expired. Sign in and start the connection again.");
    return { details: data, email: account.user.email ?? "Your account", loginNext: null };
  },
  pendingComponent: () => <main className="p-8" role="status">Loading connection request…</main>,
  errorComponent: ({ error }) => <main className="mx-auto max-w-lg space-y-4 p-8"><h1 className="text-xl font-semibold">Unable to connect</h1><p role="alert">{error instanceof Error ? error.message : "Start again from your assistant."}</p><Button asChild variant="outline"><Link to="/">Return home</Link></Button></main>,
  notFoundComponent: () => <main className="p-8">Connection request not found.</main>,
  component: Consent,
});

function Consent() {
  const { details, email, loginNext } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (loginNext) void navigate({ to: "/auth", search: { next: loginNext }, replace: true });
  }, [loginNext, navigate]);
  const clientName = details?.client?.name ?? details?.client?.client_name ?? "Your assistant";
  const scopes = details?.scopes ?? (details?.scope ?? "").split(/\s+/).filter(Boolean);
  async function switchAccount() {
    if (busy) return;
    setBusy("deny"); setError(null);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const result = await supabase.auth.signOut();
      if (result.error) throw new Error("Couldn't sign out. Please try again.");
      await navigate({ to: "/auth", search: { next: `/.lovable/oauth/consent?authorization_id=${encodeURIComponent(authorization_id)}` }, replace: true });
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Couldn't switch accounts."); setBusy(null); }
  }
  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(approve ? "approve" : "deny"); setError(null);
    try {
      const result = approve
        ? await consentOAuth().approveAuthorization(authorization_id)
        : await consentOAuth().denyAuthorization(authorization_id);
      if (result.error) throw new Error(approve ? "Couldn't approve the connection. Try again or cancel." : "Couldn't cancel the connection. Please try again.");
      const target = consentRedirect(result.data);
      if (!target) throw new Error("No return address was provided. Start again from your assistant.");
      window.location.assign(target);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Connection failed. Please try again."); setBusy(null); }
  }
  if (!details) return <main className="p-8" role="status">Opening sign in…</main>;
  return <main className="flex min-h-screen items-center justify-center px-4 py-8"><section className="w-full max-w-lg space-y-5 rounded-lg border border-border bg-card p-6">
    <h1 className="text-xl font-semibold">Connect {clientName} to Conversational AI Flows Studio</h1>
    <p className="text-sm text-muted-foreground">Signed in as {email}</p>
    <p>This lets {clientName} use this app as you.</p>
    {details.redirect_uri && <p className="break-all text-sm text-muted-foreground">Return address: {details.redirect_uri}</p>}
    <ul className="list-disc space-y-2 pl-5 text-sm"><li>Read the voice-model catalog and estimated USD prices.</li><li>Read your saved Playground sessions, transcripts and recorded metrics.</li><li>No paid AI calls, edits, deletes or access to Assistant leads.</li>{scopes.map(scope => <li key={scope}>{scopeLabel(scope)}</li>)}</ul>
    <p className="text-sm text-muted-foreground">This does not bypass this app's permissions or access rules.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button onClick={() => void decide(true)} loading={busy === "approve"} loadingLabel="Connecting…" disabled={busy !== null}>Approve connection</Button><Button variant="outline" onClick={() => void decide(false)} loading={busy === "deny"} loadingLabel="Cancelling…" disabled={busy !== null}>Cancel connection</Button></div>
    <Button variant="link" onClick={() => void switchAccount()} disabled={busy !== null}>Switch account</Button>
  </section></main>;
}