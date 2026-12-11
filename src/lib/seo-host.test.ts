import { describe, expect, it } from "vitest";
import {
  buildRobotsTxtResponse,
  isProductionSeoHost,
  PRODUCTION_ORIGIN,
  withStagingNoIndex,
} from "./seo-host";
import { siteOrigin } from "./server/ai-booking.server";
import { Route as WebAgentRoute } from "@/routes/web-agent";

describe("SEO host isolation", () => {
  it("identifies production hosts only for conversationalaistudio.online", () => {
    expect(isProductionSeoHost("https://conversationalaistudio.online/")).toBe(true);
    expect(isProductionSeoHost("https://www.conversationalaistudio.online/integrations")).toBe(true);
    expect(isProductionSeoHost("https://conversational-ai-studio-staging.lovable.app/")).toBe(false);
    expect(isProductionSeoHost("https://preview--abc.lovable.app/")).toBe(false);
    expect(isProductionSeoHost("https://staging.conversationalaistudio.online/")).toBe(false);
    expect(isProductionSeoHost("http://localhost:3000/")).toBe(false);
  });

  it("respects x-forwarded-host when checking production vs staging", () => {
    const prodReq = new Request("http://internal.worker/robots.txt", {
      headers: { "x-forwarded-host": "conversationalaistudio.online" },
    });
    expect(isProductionSeoHost(prodReq)).toBe(true);

    const stagingReq = new Request("http://internal.worker/robots.txt", {
      headers: { "x-forwarded-host": "conversational-ai-studio-staging.lovable.app" },
    });
    expect(isProductionSeoHost(stagingReq)).toBe(false);
  });

  it("serves Allow + Sitemap robots.txt on production and Disallow: / + X-Robots-Tag on staging", async () => {
    const prodRes = buildRobotsTxtResponse(
      new Request("https://conversationalaistudio.online/robots.txt"),
    );
    expect(prodRes.status).toBe(200);
    expect(prodRes.headers.get("x-robots-tag")).toBeNull();
    const prodText = await prodRes.text();
    expect(prodText).toContain("Allow: /");
    expect(prodText).toContain("Sitemap: https://conversationalaistudio.online/sitemap.xml");

    const stagingRes = buildRobotsTxtResponse(
      new Request("https://conversational-ai-studio-staging.lovable.app/robots.txt"),
    );
    expect(stagingRes.status).toBe(200);
    expect(stagingRes.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(await stagingRes.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("sets X-Robots-Tag noindex only on non-production responses", () => {
    const base = new Response("ok", { status: 200 });

    const prodOut = withStagingNoIndex(
      new Request("https://conversationalaistudio.online/"),
      base,
    );
    expect(prodOut.headers.get("x-robots-tag")).toBeNull();

    const stagingOut = withStagingNoIndex(
      new Request("https://conversational-ai-studio-staging.lovable.app/"),
      base,
    );
    expect(stagingOut.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(stagingOut.headers.get("vary")).toContain("Host");
  });

  it("clamps siteOrigin to canonical production origin for staging requests", () => {
    expect(siteOrigin(new Request("https://conversationalaistudio.online/llms.txt"))).toBe(
      PRODUCTION_ORIGIN,
    );
    expect(
      siteOrigin(new Request("https://conversational-ai-studio-staging.lovable.app/llms.txt")),
    ).toBe(PRODUCTION_ORIGIN);
  });

  it("includes SoftwareApplication and FAQPage JSON-LD schemas on /web-agent", async () => {
    const headResult = await WebAgentRoute.options.head?.({} as never);
    const scripts = headResult?.scripts ?? [];
    const jsonLdBlocks = scripts.flatMap((s) =>
      s && s.type === "application/ld+json" && typeof s.children === "string"
        ? [JSON.parse(s.children) as { "@type"?: string }]
        : [],
    );

    expect(jsonLdBlocks.map((b) => b["@type"])).toEqual(["SoftwareApplication", "FAQPage"]);
  });
});
