// Google Analytics 4 (gtag.js) + optional Meta Pixel (VITE_META_PIXEL_ID) + UTM session attribution.

// Fallback keeps tracking working even if the env var isn't injected at build time.
const measurementId =
  (import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY"] as string | undefined) ||
  "G-XESZQ4XLEL";

const DEFAULT_META_PIXEL_ID = "1024411120120161";
const rawMetaPixelId =
  (import.meta.env["VITE_META_PIXEL_ID"] as string | undefined)?.trim() || DEFAULT_META_PIXEL_ID;
export const META_PIXEL_ID = /^\d{5,25}$/.test(rawMetaPixelId) ? rawMetaPixelId : null;
const metaPixelId = META_PIXEL_ID;

const UTM_STORAGE_KEY = "mirai-utm-attribution";
const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
] as const;

export type UtmAttribution = Partial<Record<(typeof UTM_KEYS)[number], string>>;

type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  push?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

let initialized = false;
let metaPixelInitialized = false;

/** Captures UTM / click-ID params from the current URL into sessionStorage (preserves first-touch params across SPA navigation). */
export function captureUtmParams(search?: string): UtmAttribution {
  if (typeof window === "undefined") return {};
  const qs = search ?? window.location.search;
  const params = new URLSearchParams(qs);
  const incoming: UtmAttribution = {};
  let foundAny = false;

  for (const key of UTM_KEYS) {
    const val = params.get(key)?.trim();
    if (val) {
      incoming[key] = val.slice(0, 120);
      foundAny = true;
    }
  }

  const existing = getStoredUtmParams();
  if (!foundAny) return existing;

  const merged: UtmAttribution = { ...existing, ...incoming };
  try {
    window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota / privacy-mode errors
  }
  return merged;
}

export function getStoredUtmParams(): UtmAttribution {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: UtmAttribution = {};
    for (const key of UTM_KEYS) {
      const val = (parsed as Record<string, unknown>)[key];
      if (typeof val === "string" && val.trim()) {
        out[key] = val.trim().slice(0, 120);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function formatUtmSummary(utm: UtmAttribution): string | null {
  const pairs: Array<[string, string | undefined]> = [
    ["source", utm.utm_source],
    ["medium", utm.utm_medium],
    ["campaign", utm.utm_campaign],
    ["term", utm.utm_term],
    ["content", utm.utm_content],
    ["gclid", utm.gclid ? "present" : undefined],
    ["fbclid", utm.fbclid ? "present" : undefined],
  ];
  const entries = pairs.filter((pair): pair is [string, string] => Boolean(pair[1]));

  if (!entries.length) return null;
  return `Ad Attribution: ${entries.map(([k, v]) => `${k}=${v}`).join(", ")}`;
}

function initMetaPixel(): void {
  if (!metaPixelId || metaPixelInitialized || typeof window === "undefined") return;
  metaPixelInitialized = true;
  if (window.fbq) return;

  const fbq: FbqFn = function fbqShim() {
    if (fbq.callMethod) {
      // eslint-disable-next-line prefer-rest-params
      fbq.callMethod.apply(fbq, arguments as unknown as unknown[]);
    } else {
      // eslint-disable-next-line prefer-rest-params
      (fbq.queue = fbq.queue ?? []).push(arguments as unknown as unknown[]);
    }
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);

  window.fbq("init", metaPixelId);
  window.fbq("track", "PageView");
}

export function initAnalytics(): void {
  if (typeof window === "undefined") return;
  captureUtmParams();
  if (initialized) return;
  initialized = true;

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  // gtag.js only processes the Arguments object — pushing a plain array is silently ignored.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("set", "developer_id.dZjgwMW", true);
  window.gtag("js", new Date());
  window.gtag("config", measurementId);

  initMetaPixel();
}

export function trackPageView(path: string): void {
  if (typeof window === "undefined") return;
  const queryIdx = path.indexOf("?");
  if (queryIdx >= 0) captureUtmParams(path.slice(queryIdx));
  if (initialized && window.gtag) {
    window.gtag("event", "page_view", { page_path: path });
  }
  if (metaPixelInitialized && window.fbq) {
    window.fbq("track", "PageView");
  }
}

export function trackEvent(name: string, params?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (window.gtag) {
    window.gtag("event", name, params);
  }
}

/** Fires GA4 generate_lead + optional Meta Pixel Lead conversion with stored UTM parameters. */
export function trackLeadConversion(details: {
  sourcePage: string;
  currentSoftware?: string;
  cityArea?: string;
  estimatedValueInr?: number;
}): void {
  if (typeof window === "undefined") return;
  if (!window.fbq) initMetaPixel();
  const utm = getStoredUtmParams();
  const value =
    typeof details.estimatedValueInr === "number" && Number.isFinite(details.estimatedValueInr)
      ? Math.max(0, Math.round(details.estimatedValueInr))
      : undefined;
  trackEvent("generate_lead", {
    source_page: details.sourcePage,
    ...(details.currentSoftware ? { clinic_emr: details.currentSoftware } : {}),
    ...(details.cityArea ? { city_area: details.cityArea } : {}),
    ...(value !== undefined ? { value, currency: "INR" } : {}),
    ...utm,
  });
  if (window.fbq) {
    window.fbq("track", "Lead", {
      content_name: details.sourcePage,
      ...(details.currentSoftware ? { content_category: details.currentSoftware } : {}),
      ...(value !== undefined ? { value, currency: "INR" } : {}),
    });
  }
}

/** Fires GA4 roi_calculator_interact + Meta Pixel CustomizeProduct once per calculator engagement. */
export function trackCalculatorInteraction(details: {
  sourcePage: string;
  avgConsultationFee: number;
  missedCallsPerMonth: number;
  whatsappConversationsPerMonth?: number;
  monthlyTechCost: number;
  netMonthlyProfit: number;
}): void {
  if (typeof window === "undefined") return;
  if (!window.fbq) initMetaPixel();
  const utm = getStoredUtmParams();
  trackEvent("roi_calculator_interact", {
    source_page: details.sourcePage,
    avg_consultation_fee: details.avgConsultationFee,
    missed_calls_per_month: details.missedCallsPerMonth,
    ...(details.whatsappConversationsPerMonth !== undefined
      ? { whatsapp_conversations_per_month: details.whatsappConversationsPerMonth }
      : {}),
    monthly_tech_cost: details.monthlyTechCost,
    net_monthly_profit: details.netMonthlyProfit,
    currency: "INR",
    ...utm,
  });
  if (window.fbq) {
    window.fbq("track", "CustomizeProduct", {
      content_name: "clinic_roi_calculator",
      content_category: details.sourcePage,
      value: Math.max(0, Math.round(details.monthlyTechCost)),
      currency: "INR",
    });
  }
}

/** Fires Meta Pixel ViewContent for paid-ad landing pages to build retargeting audiences. */
export function trackLandingView(details: { contentName: string; sourcePage: string }): void {
  if (typeof window === "undefined") return;
  if (!window.fbq) initMetaPixel();
  const utm = getStoredUtmParams();
  trackEvent("landing_page_view", {
    content_name: details.contentName,
    source_page: details.sourcePage,
    ...utm,
  });
  if (window.fbq) {
    window.fbq("track", "ViewContent", {
      content_name: details.contentName,
      content_category: details.sourcePage,
    });
  }
}

/** Fires GA4 demo click event + optional Meta Pixel Contact event for paid-ad micro-conversions. */
export function trackDemoInteraction(details: {
  channel: "phone" | "whatsapp" | "web" | "ai";
  sourcePage: string;
}): void {
  if (typeof window === "undefined") return;
  if (!window.fbq) initMetaPixel();
  const utm = getStoredUtmParams();
  const eventName =
    details.channel === "phone"
      ? "demo_call_click"
      : details.channel === "whatsapp"
        ? "demo_whatsapp_click"
        : details.channel === "web"
          ? "demo_web_click"
          : "demo_ai_click";
  trackEvent(eventName, {
    source_page: details.sourcePage,
    channel: details.channel,
    ...utm,
  });
  if (window.fbq) {
    window.fbq("track", "Contact", {
      content_name: `${details.channel}_demo`,
      content_category: details.sourcePage,
    });
  }
}
