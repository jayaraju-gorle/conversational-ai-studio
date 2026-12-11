import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { sitemapStaticEntries, sitemapXML } from "@/lib/sitemap";
import { routeTree } from "@/routeTree.gen";

async function loadAt(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  return router.state.matches;
}

function failedMatches(matches: Awaited<ReturnType<typeof loadAt>>) {
  return matches.filter((m) => m.status !== "success").map((m) => [m.routeId, String(m.error)]);
}

// Resolve routes without rendering: jsdom never loads stylesheets, and React
// holds the whole render until any stylesheet link in the root head loads.
describe("App routing", () => {
  it("loads the index route without a loader error", async () => {
    const matches = await loadAt("/");

    expect(failedMatches(matches)).toEqual([]);
  });

  it("loads an unknown path without a loader error", async () => {
    const matches = await loadAt("/this-route-does-not-exist");

    expect(failedMatches(matches)).toEqual([]);
  });

  it("publishes only public pages, with clinic landing priority", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory(),
    });
    const xml = sitemapXML("https://conversationalaistudio.online", sitemapStaticEntries(router));
    expect(xml).not.toContain("/auth");
    expect(xml).not.toContain("/businesses");
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/web-agent</loc><priority>0.9</priority>",
    );
    expect(xml).toContain("<loc>https://conversationalaistudio.online/</loc>");
    expect(xml).toContain("<loc>https://conversationalaistudio.online/demo</loc>");
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/whatsapp-appointment-booking</loc><priority>0.8</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/ai-assistants</loc><priority>0.8</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/roi-calculator</loc><priority>0.9</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/integrations</loc><priority>0.9</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/eka-care</loc><priority>0.8</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/practo-ray</loc><priority>0.8</priority>",
    );
    expect(xml).toContain(
      "<loc>https://conversationalaistudio.online/healthplix</loc><priority>0.8</priority>",
    );
    expect(xml).not.toContain("/embed/assistant");
  });

  it("loads the website assistant embed without the public site chrome route", async () => {
    const matches = await loadAt("/embed/assistant");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.pathname === "/embed/assistant")).toBe(true);
  });

  it("loads the clinic WhatsApp landing page", async () => {
    const matches = await loadAt("/whatsapp-appointment-booking");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.pathname === "/whatsapp-appointment-booking")).toBe(true);
  });

  it("loads the AI assistants landing page", async () => {
    const matches = await loadAt("/ai-assistants");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.pathname === "/ai-assistants")).toBe(true);
  });

  it.each(["/roi-calculator", "/integrations", "/eka-care", "/practo-ray", "/healthplix"])(
    "loads the public coexistence page %s without auth",
    async (path) => {
      const matches = await loadAt(path);
      expect(failedMatches(matches)).toEqual([]);
      expect(matches.some((match) => match.pathname === path)).toBe(true);
      expect(matches.some((match) => match.routeId.startsWith("/_authenticated"))).toBe(false);
    },
  );

  it("loads the public guest demo without sign-in", async () => {
    const matches = await loadAt("/demo");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.pathname === "/demo")).toBe(true);
  });

  it("loads the web-agent demo page without an authenticated parent", async () => {
    const matches = await loadAt("/web-agent");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.routeId === "/web-agent")).toBe(true);
    expect(matches.some((match) => match.routeId.startsWith("/_authenticated"))).toBe(false);
  });

  it("loads the SEO clinic booking route without an authenticated parent", async () => {
    const matches = await loadAt("/c/hanvis-kondapur-dental-hospital-hanvi");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.routeId === "/c/$slug")).toBe(true);
    expect(matches.some((match) => match.routeId.startsWith("/_authenticated"))).toBe(false);
  });

  it("redirects legacy /web-agent/:id links to the canonical /c/:slug booking route", async () => {
    const matches = await loadAt("/web-agent/HANVI");
    expect(failedMatches(matches)).toEqual([]);
    expect(matches.some((match) => match.routeId === "/c/$slug")).toBe(true);
    expect(matches.some((match) => match.routeId.startsWith("/_authenticated"))).toBe(false);
  });
});
