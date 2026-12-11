import "./lib/error-capture";
import { handleLiveRequest } from "./lib/live-relay.server";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  buildRobotsTxtResponse,
  isProductionSeoHost,
  withStagingNoIndex,
} from "./lib/seo-host";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function allowAssistantEmbed(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.delete("x-frame-options");
  const policy = headers.get("content-security-policy");
  const frameAncestors = "frame-ancestors *";
  headers.set(
    "Content-Security-Policy",
    !policy
      ? frameAncestors
      : /frame-ancestors/i.test(policy)
        ? policy.replace(/frame-ancestors[^;]*/i, frameAncestors)
        : `${policy}; ${frameAncestors}`,
  );
  const permissions = headers.get("permissions-policy");
  if (!permissions) headers.set("Permissions-Policy", "microphone=*");
  else if (!/microphone=/i.test(permissions)) headers.set("Permissions-Policy", `${permissions}, microphone=*`);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function attachWaitUntil(request: Request, ctx: unknown): void {
  if (typeof (request as Request & { waitUntil?: unknown }).waitUntil === "function") return;
  const runtime = ctx as { waitUntil?: (work: Promise<unknown>) => void } | null;
  if (typeof runtime?.waitUntil === "function") {
    Object.defineProperty(request, "waitUntil", {
      configurable: true,
      value: runtime.waitUntil.bind(runtime),
    });
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const pathname = new URL(request.url).pathname;
      if (pathname === "/robots.txt") {
        return buildRobotsTxtResponse(request);
      }
      if (!isProductionSeoHost(request) && (pathname === "/sitemap.xml" || pathname === "/llms.txt")) {
        return new Response("Not indexable on non-production host", {
          status: 404,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Robots-Tag": "noindex, nofollow, noarchive",
            "Cache-Control": "no-store",
            Vary: "Host",
          },
        });
      }
      if (pathname === "/api/live") {
        attachWaitUntil(request, ctx);
        return handleLiveRequest(request);
      }
      if (pathname === "/api/public/assistant/voice") {
        attachWaitUntil(request, ctx);
        return handleLiveRequest(request, true);
      }
      // Expose the runtime lifetime hook to the signed receiver, rather than abandoning
      // reply generation when its bounded acknowledgement fallback finishes.
      if (pathname === "/api/public/whatsapp/webhook") {
        attachWaitUntil(request, ctx);
      }
      const handler = await getServerEntry();
      let response = await normalizeCatastrophicSsrResponse(await handler.fetch(request, env, ctx));
      if (pathname === "/embed/assistant") {
        response = allowAssistantEmbed(response);
      }
      return withStagingNoIndex(request, response);
    } catch (error) {
      console.error(error);
      return withStagingNoIndex(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
