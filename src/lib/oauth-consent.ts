import { supabase } from "@/integrations/supabase/client";

export type AuthorizationDetails = {
  client?: { name?: string; client_name?: string };
  user?: { email?: string };
  scope?: string;
  scopes?: string[];
  redirect_uri?: string;
  redirect_url?: string;
  redirect_to?: string;
};
type OAuthResult = { data: AuthorizationDetails | null; error: { message: string } | null };
type OAuthMethods = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
};
// Local compatibility wrapper for the auth SDK's beta namespace; no raw endpoints.
export function consentOAuth() {
  return (supabase.auth as unknown as { oauth: OAuthMethods }).oauth;
}
export function consentRedirect(details: AuthorizationDetails | null) {
  return details?.redirect_url ?? details?.redirect_to;
}
export function scopeLabel(scope: string) {
  if (scope === "openid") return "Confirm your signed-in identity";
  if (scope === "email") return "Share your email address";
  if (scope === "profile") return "Share your basic profile";
  return `Additional permission requested: ${scope}`;
}