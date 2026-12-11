import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildClinicIndexNowUrls,
  INDEXNOW_ENDPOINT,
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  isProductionIndexNowHost,
  submitUrlsToIndexNow,
} from "./indexnow.server";

describe("indexnow.server", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds canonical clinic, directory, llms.txt, and sitemap URLs", () => {
    const urls = buildClinicIndexNowUrls({
      id: "11111111-1111-4111-8111-111111111111",
      name: "Hanvi's Kondapur Dental Hospital",
      shortCode: "HANVI",
    });
    expect(urls).toEqual([
      "https://conversationalaistudio.online/c/hanvis-kondapur-dental-hospital-hanvi",
      "https://conversationalaistudio.online/clinics",
      "https://conversationalaistudio.online/llms.txt",
      "https://conversationalaistudio.online/sitemap.xml",
    ]);
  });

  it("only treats the production domain as eligible for automatic pings", () => {
    expect(isProductionIndexNowHost("https://conversationalaistudio.online")).toBe(true);
    expect(isProductionIndexNowHost("https://staging.conversationalaistudio.online")).toBe(false);
    expect(isProductionIndexNowHost("http://localhost:3000")).toBe(false);
  });

  it("skips pings from staging hosts unless forced", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await submitUrlsToIndexNow(
      ["https://conversationalaistudio.online/c/hanvis-kondapur-dental-hospital-hanvi"],
      { requestOrigin: "https://staging.conversationalaistudio.online" },
    );
    expect(res.ok).toBe(true);
    expect(res.skipped).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the official IndexNow JSON payload on production", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    const urls = [
      "https://conversationalaistudio.online/c/hanvis-kondapur-dental-hospital-hanvi",
      "https://conversationalaistudio.online/llms.txt",
    ];
    const res = await submitUrlsToIndexNow(urls, {
      requestOrigin: "https://conversationalaistudio.online",
    });
    expect(res.ok).toBe(true);
    expect(res.status).toBe(202);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe(INDEXNOW_ENDPOINT);
    expect(JSON.parse(String(init.body))).toEqual({
      host: INDEXNOW_HOST,
      key: INDEXNOW_KEY,
      keyLocation: INDEXNOW_KEY_LOCATION,
      urlList: urls,
    });
  });
});
