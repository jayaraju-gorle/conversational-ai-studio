import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureUtmParams,
  formatUtmSummary,
  getStoredUtmParams,
  META_PIXEL_ID,
  trackCalculatorInteraction,
  trackDemoInteraction,
  trackLandingView,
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

  it("fires GA4 generate_lead and Meta Pixel Lead conversion events with stored UTMs and optional INR value", () => {
    captureUtmParams("?utm_source=google&utm_campaign=eka_care_search");
    const gtag = vi.fn();
    const fbq = vi.fn();
    window.gtag = gtag;
    window.fbq = fbq;

    trackLeadConversion({
      sourcePage: "/roi-calculator",
      currentSoftware: "Eka Care",
      cityArea: "Hyderabad",
      estimatedValueInr: 1605,
    });

    expect(gtag).toHaveBeenCalledWith("event", "generate_lead", {
      source_page: "/roi-calculator",
      clinic_emr: "Eka Care",
      city_area: "Hyderabad",
      value: 1605,
      currency: "INR",
      utm_source: "google",
      utm_campaign: "eka_care_search",
    });
    expect(fbq).toHaveBeenCalledWith("track", "Lead", {
      content_name: "/roi-calculator",
      content_category: "Eka Care",
      value: 1605,
      currency: "INR",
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

  it("fires Meta Pixel ViewContent and CustomizeProduct events for the ROI calculator funnel", () => {
    captureUtmParams("?utm_source=instagram&utm_medium=reels");
    const gtag = vi.fn();
    const fbq = vi.fn();
    window.gtag = gtag;
    window.fbq = fbq;

    trackLandingView({ contentName: "clinic_roi_calculator", sourcePage: "/roi-calculator" });
    expect(fbq).toHaveBeenCalledWith("track", "ViewContent", {
      content_name: "clinic_roi_calculator",
      content_category: "/roi-calculator",
    });

    trackCalculatorInteraction({
      sourcePage: "/roi-calculator",
      avgConsultationFee: 1000,
      missedCallsPerMonth: 150,
      monthlyTechCost: 2582,
      netMonthlyProfit: 72418,
    });
    expect(fbq).toHaveBeenCalledWith("track", "CustomizeProduct", {
      content_name: "clinic_roi_calculator",
      content_category: "/roi-calculator",
      value: 2582,
      currency: "INR",
    });
  });

  it("exposes the configured Meta Pixel ID by default", () => {
    expect(META_PIXEL_ID).toBe("1024411120120161");
  });
});
