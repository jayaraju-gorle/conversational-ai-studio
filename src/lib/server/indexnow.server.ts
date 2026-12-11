import { buildClinicSlug } from "@/lib/ai-booking";

export const INDEXNOW_HOST = "conversationalaistudio.online";
export const INDEXNOW_ORIGIN = `https://${INDEXNOW_HOST}`;
export const INDEXNOW_KEY = "c4a9e27f8b314d609a5e1f2c8d7b3a41";
export const INDEXNOW_KEY_LOCATION = `${INDEXNOW_ORIGIN}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export type IndexNowResult = {
  ok: boolean;
  skipped?: boolean;
  status?: number;
  urls: string[];
  reason?: string;
};

export function buildClinicIndexNowUrls(clinic: {
  id: string;
  name: string;
  shortCode?: string | null;
}): string[] {
  const slug = clinic.shortCode ? buildClinicSlug(clinic.name, clinic.shortCode) : clinic.id;
  return [
    `${INDEXNOW_ORIGIN}/c/${encodeURIComponent(slug)}`,
    `${INDEXNOW_ORIGIN}/clinics`,
    `${INDEXNOW_ORIGIN}/llms.txt`,
    `${INDEXNOW_ORIGIN}/sitemap.xml`,
  ];
}

export function isProductionIndexNowHost(originOrHost?: string | null): boolean {
  if (!originOrHost) return false;
  try {
    const host = originOrHost.includes("://")
      ? new URL(originOrHost).hostname.toLowerCase()
      : originOrHost.trim().toLowerCase();
    return host === INDEXNOW_HOST || host === `www.${INDEXNOW_HOST}`;
  } catch {
    return false;
  }
}

export async function submitUrlsToIndexNow(
  urls: string[],
  options?: { requestOrigin?: string | null; force?: boolean },
): Promise<IndexNowResult> {
  const validUrls = Array.from(
    new Set(
      urls.filter((u) => {
        try {
          const parsed = new URL(u);
          return parsed.protocol === "https:" && parsed.hostname === INDEXNOW_HOST;
        } catch {
          return false;
        }
      }),
    ),
  );

  if (!validUrls.length) {
    return { ok: false, skipped: true, urls: [], reason: "No valid production URLs to submit." };
  }

  if (!options?.force && options?.requestOrigin && !isProductionIndexNowHost(options.requestOrigin)) {
    return {
      ok: true,
      skipped: true,
      urls: validUrls,
      reason: "Skipped IndexNow ping on non-production host.",
    };
  }

  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: INDEXNOW_HOST,
        key: INDEXNOW_KEY,
        keyLocation: INDEXNOW_KEY_LOCATION,
        urlList: validUrls,
      }),
      signal: AbortSignal.timeout(4000),
    });
    return {
      ok: res.ok || res.status === 202,
      status: res.status,
      urls: validUrls,
      ...(res.ok || res.status === 202 ? {} : { reason: `IndexNow returned HTTP ${res.status}` }),
    };
  } catch (error) {
    return {
      ok: false,
      urls: validUrls,
      reason: error instanceof Error ? error.message : "IndexNow request failed",
    };
  }
}
