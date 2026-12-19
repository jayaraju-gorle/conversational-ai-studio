import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  PhoneMissed,
  Rocket,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import {
  calculateClinicRoi,
  CLINIC_SPECIALTY_PRESETS,
  DEFAULT_AVG_CALL_MINUTES,
  DEFAULT_BOOKING_CONVERSION_PCT,
  DEFAULT_CONSULTATION_FEE_INR,
  DEFAULT_PHONE_CALLS_PER_MONTH,
  DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
  formatInr,
  formatRoiSummary,
} from "@/components/integrations/InteractiveRoiCalculator";
import { trackCalculatorInteraction, trackEvent, trackLandingView } from "@/lib/analytics";
import { saveStoredRoiPilotContext } from "@/lib/pilot-setup";

export function SimpleRoiLanding() {
  const [avgConsultationFee, setAvgConsultationFee] = useState(DEFAULT_CONSULTATION_FEE_INR);
  const [missedCallsPerMonth, setMissedCallsPerMonth] = useState(DEFAULT_PHONE_CALLS_PER_MONTH);
  const [whatsappConversationsPerMonth, setWhatsappConversationsPerMonth] = useState(
    DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
  );
  const [activePreset, setActivePreset] = useState<string | null>("dental");
  const hasTrackedInteraction = useRef(false);

  const roi = calculateClinicRoi({
    avgConsultationFee,
    missedCallsPerMonth,
    whatsappConversationsPerMonth,
    bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
    avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
  });

  useEffect(() => {
    trackLandingView({
      contentName: "clinic_roi_calculator",
      sourcePage: "/roi-calculator",
    });
  }, []);

  function markInteracted(next: ReturnType<typeof calculateClinicRoi>) {
    if (hasTrackedInteraction.current) return;
    hasTrackedInteraction.current = true;
    trackCalculatorInteraction({
      sourcePage: "/roi-calculator",
      avgConsultationFee: next.avgConsultationFee,
      missedCallsPerMonth: next.missedCallsPerMonth,
      whatsappConversationsPerMonth: next.whatsappConversationsPerMonth,
      monthlyTechCost: next.monthlyTechCost,
      netMonthlyProfit: next.netMonthlyProfit,
    });
  }

  function applyPreset(preset: (typeof CLINIC_SPECIALTY_PRESETS)[number]) {
    setActivePreset(preset.id);
    setAvgConsultationFee(preset.avgConsultationFee);
    setMissedCallsPerMonth(preset.missedCallsPerMonth);
    setWhatsappConversationsPerMonth(preset.whatsappConversationsPerMonth);
    markInteracted(
      calculateClinicRoi({
        avgConsultationFee: preset.avgConsultationFee,
        missedCallsPerMonth: preset.missedCallsPerMonth,
        whatsappConversationsPerMonth: preset.whatsappConversationsPerMonth,
        bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
        avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
      }),
    );
  }

  function handleStartPilotClick() {
    saveStoredRoiPilotContext({
      summary: formatRoiSummary(roi),
      netMonthlyProfit: roi.netMonthlyProfit,
      annualNetProfit: roi.annualNetProfit,
      monthlyTechCost: roi.monthlyTechCost,
    });
    trackEvent("roi_start_pilot_click", {
      source_page: "/roi-calculator",
      net_monthly_profit: roi.netMonthlyProfit,
      monthly_tech_cost: roi.monthlyTechCost,
      currency: "INR",
    });
  }

  const dailyCalls = Math.round((missedCallsPerMonth / 30) * 10) / 10;
  const dailyChats = Math.round((whatsappConversationsPerMonth / 30) * 10) / 10;

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicSiteHeader current="roi-calculator" />

      <main className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[440px] bg-[radial-gradient(65%_65%_at_50%_0%,hsl(var(--primary)/0.16),transparent_72%)]"
        />

        <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
          {/* Compact, single-purpose ad headline */}
          <header className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Free 2-Week Clinic Pilot · Live ROI Calculator
            </p>
            <h1 className="mt-3 text-2xl font-semibold leading-[1.12] tracking-tight sm:text-4xl">
              How much extra profit are{" "}
              <span className="text-primary">missed calls &amp; WhatsApp chats</span> costing your
              clinic?
            </h1>
            <p className="mt-2.5 text-sm text-muted-foreground sm:text-base">
              Pick your specialty or adjust 3 sliders to see your monthly upside — and launch your
              pilot in 2 minutes.
            </p>
          </header>

          {/* Single focused calculator card — inputs left, unmistakable lucrative value + pilot CTA right */}
          <section
            aria-label="Clinic ROI calculator"
            className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm sm:mt-8"
          >
            <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)]">
              {/* Left: 1-tap specialty chips + 3 simple sliders */}
              <div className="space-y-5 p-5 sm:p-7">
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Clinic specialty presets"
                >
                  {CLINIC_SPECIALTY_PRESETS.map((preset) => {
                    const isActive = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => applyPreset(preset)}
                        className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          isActive
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* 1. Consultation Fee */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="simple-roi-fee" className="text-sm font-medium text-foreground">
                      Average consultation fee
                    </label>
                    <span
                      data-testid="simple-roi-fee-value"
                      className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary"
                    >
                      {formatInr(avgConsultationFee)}
                    </span>
                  </div>
                  <input
                    id="simple-roi-fee"
                    type="range"
                    min={300}
                    max={2500}
                    step={50}
                    value={avgConsultationFee}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      setActivePreset(null);
                      setAvgConsultationFee(value);
                      markInteracted(
                        calculateClinicRoi({
                          avgConsultationFee: value,
                          missedCallsPerMonth,
                          whatsappConversationsPerMonth,
                          bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
                          avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
                        }),
                      );
                    }}
                    className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                    <span>₹300</span>
                    <span>₹2,500</span>
                  </div>
                </div>

                {/* 2. Missed Calls */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="simple-roi-calls"
                      className="flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      <PhoneMissed className="h-3.5 w-3.5 text-primary" />
                      Missed calls / month
                    </label>
                    <span
                      data-testid="simple-roi-calls-value"
                      className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary"
                    >
                      {missedCallsPerMonth} calls
                    </span>
                  </div>
                  <input
                    id="simple-roi-calls"
                    type="range"
                    min={0}
                    max={300}
                    step={5}
                    value={missedCallsPerMonth}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      setActivePreset(null);
                      setMissedCallsPerMonth(value);
                      markInteracted(
                        calculateClinicRoi({
                          avgConsultationFee,
                          missedCallsPerMonth: value,
                          whatsappConversationsPerMonth,
                          bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
                          avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
                        }),
                      );
                    }}
                    className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                    <span>0 / mo</span>
                    <span>~{dailyCalls} missed/day</span>
                    <span>300 / mo</span>
                  </div>
                </div>

                {/* 3. WhatsApp Enquiries */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="simple-roi-whatsapp"
                      className="flex items-center gap-1.5 text-sm font-medium text-foreground"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      WhatsApp enquiries / month
                    </label>
                    <span
                      data-testid="simple-roi-whatsapp-value"
                      className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-sm font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                    >
                      {whatsappConversationsPerMonth} chats
                    </span>
                  </div>
                  <input
                    id="simple-roi-whatsapp"
                    type="range"
                    min={0}
                    max={400}
                    step={5}
                    value={whatsappConversationsPerMonth}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      setActivePreset(null);
                      setWhatsappConversationsPerMonth(value);
                      markInteracted(
                        calculateClinicRoi({
                          avgConsultationFee,
                          missedCallsPerMonth,
                          whatsappConversationsPerMonth: value,
                          bookingConversionPct: DEFAULT_BOOKING_CONVERSION_PCT,
                          avgCallMinutes: DEFAULT_AVG_CALL_MINUTES,
                        }),
                      );
                    }}
                    className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-emerald-600"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                    <span>0 / mo</span>
                    <span>~{dailyChats} chats/day</span>
                    <span>400 / mo</span>
                  </div>
                </div>

                <p className="text-[11px] text-muted-foreground">
                  Based on a conservative {DEFAULT_BOOKING_CONVERSION_PCT}% booking conversion rate
                  and Mirai&apos;s pay-as-you-go pricing.
                </p>
              </div>

              {/* Right: ONE unmistakable lucrative value card + direct Pilot CTA */}
              <div className="flex flex-col justify-between border-t border-border bg-gradient-to-br from-primary/10 via-primary/5 to-card p-5 sm:p-7 lg:border-l lg:border-t-0">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                      <TrendingUp className="h-4 w-4" />
                      Extra Profit You Can Recover
                    </span>
                    <span
                      data-testid="simple-roi-multiple"
                      className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-300"
                    >
                      {roi.roiMultiple}× return
                    </span>
                  </div>

                  <div>
                    <p
                      data-testid="simple-roi-monthly-profit"
                      className="font-mono text-4xl font-bold tracking-tight text-foreground sm:text-5xl"
                    >
                      {formatInr(roi.netMonthlyProfit)}
                      <span className="ml-1.5 text-base font-normal text-muted-foreground">
                        / month
                      </span>
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      That&apos;s{" "}
                      <strong
                        data-testid="simple-roi-annual-profit"
                        className="font-mono font-semibold text-foreground"
                      >
                        {formatInr(roi.annualNetProfit)} / year
                      </strong>{" "}
                      in extra net OPD profit.
                    </p>
                  </div>

                  {/* 3 ultra-scannable value proof points */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-xl border border-border/80 bg-background/80 p-3">
                      <p className="text-[11px] text-muted-foreground">Recovered</p>
                      <p
                        data-testid="simple-roi-visits"
                        className="mt-0.5 font-mono text-base font-semibold text-foreground sm:text-lg"
                      >
                        {roi.recoveredAppointments} visits
                      </p>
                      <p className="text-[10px] text-muted-foreground">per month</p>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-background/80 p-3">
                      <p className="text-[11px] text-muted-foreground">Est. AI cost</p>
                      <p
                        data-testid="simple-roi-cost"
                        className="mt-0.5 font-mono text-base font-semibold text-primary sm:text-lg"
                      >
                        {formatInr(roi.monthlyTechCost)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">vs. ₹20k staff</p>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-background/80 p-3">
                      <p className="text-[11px] text-muted-foreground">Break-even</p>
                      <p
                        data-testid="simple-roi-breakeven"
                        className="mt-0.5 font-mono text-base font-semibold text-emerald-700 dark:text-emerald-300 sm:text-lg"
                      >
                        {roi.breakevenVisits} {roi.breakevenVisits === 1 ? "visit" : "visits"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">to pay for itself</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <Button
                    asChild
                    size="lg"
                    className="h-13 w-full text-base font-semibold shadow-md"
                  >
                    <Link to="/start-pilot" onClick={handleStartPilotClick}>
                      <Rocket className="h-4 w-4" />
                      Start My Free Pilot
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {[
                      "2-min setup",
                      "Portal opens immediately",
                      "Keep your existing number",
                    ].map((point) => (
                      <li key={point} className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Minimal secondary path for curious visitors without cluttering the ad funnel */}
          <p className="mt-6 text-center text-xs text-muted-foreground sm:text-sm">
            Want to explore first?{" "}
            <Link
              to="/"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              See how Mirai works
            </Link>{" "}
            ·{" "}
            <Link
              to="/web-agent"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Try live demo
            </Link>{" "}
            ·{" "}
            <a
              href="/#contact-us"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Contact us
            </a>
          </p>
        </div>
      </main>

      <PublicSiteFooter />
    </div>
  );
}
