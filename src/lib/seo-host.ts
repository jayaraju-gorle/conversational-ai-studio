export const PRODUCTION_HOST = "conversationalaistudio.online";
export const PRODUCTION_ORIGIN = `https://${PRODUCTION_HOST}`;

export const PROD_ROBOTS_TXT = `User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Twitterbot
Allow: /

User-agent: facebookexternalhit
Allow: /

User-agent: *
Allow: /

Sitemap: https://conversationalaistudio.online/sitemap.xml
`;

export const NON_PROD_ROBOTS_TXT = `User-agent: *
Disallow: /
`;

function normalizeHostname(raw: string): string {
  const first = raw.split(",")[0]?.trim() ?? "";
  return first.replace(/:\d+$/, "").toLowerCase();
}

export function getRequestHostname(input: Request | URL | string): string {
  if (typeof input === "string") {
    try {
      const parsed = input.includes("://")
        ? new URL(input)
        : new URL(`https://${input}`);
      return parsed.hostname.toLowerCase();
    } catch {
      return normalizeHostname(input);
    }
  }

  if (input instanceof URL) {
    return input.hostname.toLowerCase();
  }

  const forwardedHost = input.headers.get("x-forwarded-host");
  if (forwardedHost) {
    return normalizeHostname(forwardedHost);
  }

  const hostHeader = input.headers.get("host");
  if (hostHeader) {
    return normalizeHostname(hostHeader);
  }

  try {
    return new URL(input.url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function isProductionSeoHost(input: Request | URL | string): boolean {
  const hostname = getRequestHostname(input);
  return hostname === PRODUCTION_HOST || hostname === `www.${PRODUCTION_HOST}`;
}

function appendVaryHost(headers: Headers): void {
  const existing = headers.get("vary");
  if (!existing) {
    headers.set("Vary", "Host");
  } else if (!/\bhost\b/i.test(existing)) {
    headers.set("Vary", `${existing}, Host`);
  }
}

export function buildRobotsTxtResponse(request: Request): Response {
  if (isProductionSeoHost(request)) {
    return new Response(PROD_ROBOTS_TXT, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        Vary: "Host",
      },
    });
  }

  return new Response(NON_PROD_ROBOTS_TXT, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "no-store",
      Vary: "Host",
    },
  });
}

export function withStagingNoIndex(request: Request, response: Response): Response {
  if (isProductionSeoHost(request)) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  appendVaryHost(headers);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
