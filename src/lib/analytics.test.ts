import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureUtmParams,
  formatUtmSummary,
  getStoredUtmParams,
  trackDemoInteraction,
  trackLeadConversion,
} from "@/lib/analytics";

describe("UTM attribution and paid-ad conversion tracking", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    delete window.gtag;
    delete window.fbq;
  });

  it("captures and persists UTM parameters across SPA navigations", () => {
    const captured = captureUtmParams(
      "?utm_source=meta&utm_medium=paid_social&utm_campaign=dental_hyd&utm_content=reel_v1&fbclid=abc123",
    );
    expect(captured).toEqual({
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "dental_hyd",
      utm_content: "reel_v1",
      fbclid: "abc123",
    });

    // Subsequent navigation without UTM query params preserves stored attribution
    expect(captureUtmParams("")).toEqual(captured);
    expect(getStoredUtmParams()).toEqual(captured);
    expect(formatUtmSummary(captured)).toBe(
      "Ad Attribution: source=meta, medium=paid_social, campaign=dental_hyd, content=reel_v1, fbclid=present",
    );
  });

  it("fires GA4 generate_lead and Meta Pixel Lead conversion events with stored UTMs", () => {
    captureUtmParams("?utm_source=google&utm_campaign=eka_care_search");
    const gtag = vi.fn();
    const fbq = vi.fn();
    window.gtag = gtag;
    window.fbq = fbq;

    trackLeadConversion({
      sourcePage: "/eka-care",
      currentSoftware: "Eka Care",
      cityArea: "Hyderabad",
    });

    expect(gtag).toHaveBeenCalledWith("event", "generate_lead", {
      source_page: "/eka-care",
      clinic_emr: "Eka Care",
      city_area: "Hyderabad",
      utm_source: "google",
      utm_campaign: "eka_care_search",
    });
    expect(fbq).toHaveBeenCalledWith("track", "Lead", {
      content_name: "/eka-care",
      content_category: "Eka Care",
    });
  });

  it("fires demo click conversion events for phone and WhatsApp", () => {
    const gtag = vi.fn();
    const fbq = vi.fn();
    window.gtag = gtag;
    window.fbq = fbq;

    trackDemoInteraction({ channel: "phone", sourcePage: "/practo-ray" });
    expect(gtag).toHaveBeenCalledWith("event", "demo_call_click", {
      source_page: "/practo-ray",
      channel: "phone",
    });
    expect(fbq).toHaveBeenCalledWith("track", "Contact", {
      content_name: "phone_demo",
      content_category: "/practo-ray",
    });
  });
});
