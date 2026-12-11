import { useEffect, useRef, useState } from "react";
import {
  Calculator,
  Clock3,
  IndianRupee,
  MessageCircle,
  PhoneMissed,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { trackCalculatorInteraction } from "@/lib/analytics";

export const PLATFORM_BASE_COST_INR = 750;
export const VOICE_RATE_PER_MINUTE_INR = 6;
export const WHATSAPP_COST_PER_CONVERSATION_INR = 0.15;
export const DEFAULT_AVG_CALL_MINUTES = 2;
/** Research-backed Indian outpatient clinic baseline: 175 monthly enquiries split 40% phone (70) / 60% WhatsApp (105). */
export const DEFAULT_PHONE_CALLS_PER_MONTH = 70;
export const DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH = 105;
export const TYPICAL_PHONE_SHARE = 0.4;
export const DEFAULT_BOOKING_CONVERSION_PCT = 25;
export const DEFAULT_CONSULTATION_FEE_INR = 750;
/** Baseline monthly cost at 70 two-minute calls + 105 WhatsApp chats (₹750 platform + ₹840 voice + ₹16 WhatsApp). */
export const MONTHLY_TECH_COST_INR = 1606;

/**
 * Specialty presets grounded in 2026 Indian clinic enquiry data:
 * - General / Gynaec clinics get heavier phone share (~50–53%) via Google Maps & repeat callers.
 * - Dental / Ortho sits near the blended Indian clinic average (~40% phone / 60% WhatsApp).
 * - Derm / Aesthetic / Specialist skews strongly WhatsApp-first (~35% phone / 65% WhatsApp).
 */
export const CLINIC_SPECIALTY_PRESETS = [
  {
    id: "general",
    label: "General / Family",
    avgConsultationFee: 500,
    missedCallsPerMonth: 90,
    whatsappConversationsPerMonth: 80,
    bookingConversionPct: 28,
    avgCallMinutes: 2,
  },
  {
    id: "dental",
    label: "Dental / Ortho",
    avgConsultationFee: 750,
    missedCallsPerMonth: 70,
    whatsappConversationsPerMonth: 105,
    bookingConversionPct: 25,
    avgCallMinutes: 2,
  },
  {
    id: "gynaec",
    label: "Gynaec / Paediatrics",
    avgConsultationFee: 800,
    missedCallsPerMonth: 100,
    whatsappConversationsPerMonth: 100,
    bookingConversionPct: 28,
    avgCallMinutes: 2,
  },
  {
    id: "specialist",
    label: "Derm / Aesthetic",
    avgConsultationFee: 1200,
    missedCallsPerMonth: 55,
    whatsappConversationsPerMonth: 105,
    bookingConversionPct: 25,
    avgCallMinutes: 2,
  },
] as const;

const CALL_DURATION_OPTIONS = [1.5, 2, 3] as const;

export type RoiInputs = {
  avgConsultationFee: number;
  missedCallsPerMonth: number;
  whatsappConversationsPerMonth?: number;
  bookingConversionPct?: number;
  avgCallMinutes?: number;
};

export type RoiCalculation = {
  avgConsultationFee: number;
  missedCallsPerMonth: number;
  whatsappConversationsPerMonth: number;
  totalConversationsPerMonth: number;
  phoneSharePct: number;
  whatsappSharePct: number;
  bookingConversionPct: number;
  avgCallMinutes: number;
  recoveredAppointments: number;
  totalVoiceMinutes: number;
  platformCost: number;
  voiceRuntimeCost: number;
  whatsappCost: number;
  monthlyTechCost: number;
  grossRevenueProtected: number;
  annualRevenueProtected: number;
  netMonthlyProfit: number;
  annualNetProfit: number;
  roiPercentage: number;
  roiMultiple: number;
  costPerPatient: number;
  breakevenVisits: number;
};

export function calculateClinicRoi(inputs: RoiInputs): RoiCalculation {
  const avgConsultationFee = Math.max(100, Math.round(inputs.avgConsultationFee));
  const missedCallsPerMonth = Math.max(0, Math.round(inputs.missedCallsPerMonth));
  const whatsappConversationsPerMonth = Math.max(
    0,
    Math.round(inputs.whatsappConversationsPerMonth ?? DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH),
  );
  const totalConversationsPerMonth = Math.max(
    1,
    missedCallsPerMonth + whatsappConversationsPerMonth,
  );
  const phoneSharePct = Math.round((missedCallsPerMonth / totalConversationsPerMonth) * 100);
  const whatsappSharePct = 100 - phoneSharePct;

  const bookingConversionPct = Math.min(
    100,
    Math.max(1, Math.round(inputs.bookingConversionPct ?? DEFAULT_BOOKING_CONVERSION_PCT)),
  );
  const avgCallMinutes = Math.max(0.5, Number(inputs.avgCallMinutes ?? DEFAULT_AVG_CALL_MINUTES));

  const recoveredAppointments = Math.max(
    1,
    Math.round((totalConversationsPerMonth * bookingConversionPct) / 100),
  );
  const totalVoiceMinutes = Math.round(missedCallsPerMonth * avgCallMinutes);
  const platformCost = PLATFORM_BASE_COST_INR;
  const voiceRuntimeCost = Math.round(totalVoiceMinutes * VOICE_RATE_PER_MINUTE_INR);
  const whatsappCost =
    whatsappConversationsPerMonth === 0
      ? 0
      : Math.max(1, Math.round(whatsappConversationsPerMonth * WHATSAPP_COST_PER_CONVERSATION_INR));
  const monthlyTechCost = platformCost + voiceRuntimeCost + whatsappCost;

  const grossRevenueProtected = avgConsultationFee * recoveredAppointments;
  const annualRevenueProtected = grossRevenueProtected * 12;
  const netMonthlyProfit = grossRevenueProtected - monthlyTechCost;
  const annualNetProfit = netMonthlyProfit * 12;
  const roiPercentage = Math.round((netMonthlyProfit / monthlyTechCost) * 100);
  const roiMultiple = Number((grossRevenueProtected / monthlyTechCost).toFixed(1));
  const costPerPatient = Math.round(monthlyTechCost / recoveredAppointments);
  const breakevenVisits = Math.ceil(monthlyTechCost / avgConsultationFee);

  return {
    avgConsultationFee,
    missedCallsPerMonth,
    whatsappConversationsPerMonth,
    totalConversationsPerMonth,
    phoneSharePct,
    whatsappSharePct,
    bookingConversionPct,
    avgCallMinutes,
    recoveredAppointments,
    totalVoiceMinutes,
    platformCost,
    voiceRuntimeCost,
    whatsappCost,
    monthlyTechCost,
    grossRevenueProtected,
    annualRevenueProtected,
    netMonthlyProfit,
    annualNetProfit,
    roiPercentage,
    roiMultiple,
    costPerPatient,
    breakevenVisits,
  };
}

export function formatInr(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = `₹${abs.toLocaleString("en-IN")}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

export function formatRoiSummary(roi: RoiCalculation): string {
  return `ROI Calc: fee=${formatInr(roi.avgConsultationFee)}, total=${roi.totalConversationsPerMonth}/mo (${roi.missedCallsPerMonth} calls ${roi.avgCallMinutes}m + ${roi.whatsappConversationsPerMonth} WA), conv=${roi.bookingConversionPct}% (~${roi.recoveredAppointments} visits), est_cost=${formatInr(roi.monthlyTechCost)}/mo, net=${formatInr(roi.netMonthlyProfit)}/mo`;
}

export function InteractiveRoiCalculator({
  eyebrow = "Interactive Clinic ROI Calculator",
  heading = "See how much missed-call & WhatsApp revenue Mirai protects each month",
  subtitle = "Pick your clinic specialty or adjust phone calls, WhatsApp conversations, and consultation fee. Both monthly revenue and usage-based AI cost update live.",
  sourcePage = "/roi-calculator",
  onCalculationChange,
}: {
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  sourcePage?: string;
  onCalculationChange?: (roi: RoiCalculation) => void;
}) {
  const [avgConsultationFee, setAvgConsultationFee] = useState(DEFAULT_CONSULTATION_FEE_INR);
  const [missedCallsPerMonth, setMissedCallsPerMonth] = useState(DEFAULT_PHONE_CALLS_PER_MONTH);
  const [whatsappConversationsPerMonth, setWhatsappConversationsPerMonth] = useState(
    DEFAULT_WHATSAPP_CONVERSATIONS_PER_MONTH,
  );
  const [bookingConversionPct, setBookingConversionPct] = useState(DEFAULT_BOOKING_CONVERSION_PCT);
  const [avgCallMinutes, setAvgCallMinutes] = useState<number>(DEFAULT_AVG_CALL_MINUTES);
  const [activePreset, setActivePreset] = useState<string | null>("dental");
  const hasTrackedInteraction = useRef(false);

  const roi = calculateClinicRoi({
    avgConsultationFee,
    missedCallsPerMonth,
    whatsappConversationsPerMonth,
    bookingConversionPct,
    avgCallMinutes,
  });

  useEffect(() => {
    onCalculationChange?.(roi);
    // Intentionally depend on scalar inputs to avoid identity churn loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    avgConsultationFee,
    missedCallsPerMonth,
    whatsappConversationsPerMonth,
    bookingConversionPct,
    avgCallMinutes,
  ]);

  function markInteracted(next: RoiCalculation) {
    if (hasTrackedInteraction.current) return;
    hasTrackedInteraction.current = true;
    trackCalculatorInteraction({
      sourcePage,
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
    setBookingConversionPct(preset.bookingConversionPct);
    setAvgCallMinutes(preset.avgCallMinutes);
    markInteracted(calculateClinicRoi(preset));
  }

  function applyTypicalSplit() {
    const total = Math.max(20, missedCallsPerMonth + whatsappConversationsPerMonth);
    const nextCalls = Math.min(300, Math.max(5, Math.round((total * TYPICAL_PHONE_SHARE) / 5) * 5));
    const nextWa = Math.min(400, Math.max(0, total - nextCalls));
    setActivePreset(null);
    setMissedCallsPerMonth(nextCalls);
    setWhatsappConversationsPerMonth(nextWa);
    markInteracted(
      calculateClinicRoi({
        avgConsultationFee,
        missedCallsPerMonth: nextCalls,
        whatsappConversationsPerMonth: nextWa,
        bookingConversionPct,
        avgCallMinutes,
      }),
    );
  }

  const dailyCallsApprox = Math.round((missedCallsPerMonth / 30) * 10) / 10;
  const dailyWhatsappApprox = Math.round((whatsappConversationsPerMonth / 30) * 10) / 10;
  const isNearTypicalSplit = Math.abs(roi.phoneSharePct - 40) <= 3;

  return (
    <section
      aria-labelledby="roi-calculator-heading"
      className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8"
    >
      <div className="max-w-3xl space-y-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-primary">
          <Calculator className="h-3.5 w-3.5" />
          {eyebrow}
        </p>
        <h2
          id="roi-calculator-heading"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          {heading}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
      </div>

      {/* Quick clinic specialty presets — each preset reflects real Indian clinic channel mix */}
      <div
        className="mt-5 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Clinic specialty presets"
      >
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Quick preset:
        </span>
        {CLINIC_SPECIALTY_PRESETS.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              aria-pressed={isActive}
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

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.15fr)] lg:items-start">
        {/* Sliders & dynamic usage-based cost breakdown */}
        <div className="space-y-5 rounded-xl border border-border bg-background/70 p-4 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="roi-fee-slider" className="text-sm font-medium text-foreground">
                Average consultation fee
              </label>
              <span className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary">
                {formatInr(avgConsultationFee)}
              </span>
            </div>
            <input
              id="roi-fee-slider"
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
                    bookingConversionPct,
                    avgCallMinutes,
                  }),
                );
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>₹300</span>
              <span>₹750 typical</span>
              <span>₹2,500</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="roi-missed-calls-slider"
                className="flex items-center gap-1.5 text-sm font-medium text-foreground"
              >
                <PhoneMissed className="h-3.5 w-3.5 text-primary" />
                Missed phone calls / month
              </label>
              <span
                data-testid="roi-phone-count"
                className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary"
              >
                {missedCallsPerMonth} calls
              </span>
            </div>
            <input
              id="roi-missed-calls-slider"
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
                    bookingConversionPct,
                    avgCallMinutes,
                  }),
                );
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>0 / mo</span>
              <span>
                ~{dailyCallsApprox}/day · {roi.phoneSharePct}% of total
              </span>
              <span>300 / mo</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="roi-whatsapp-slider"
                className="flex items-center gap-1.5 text-sm font-medium text-foreground"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                WhatsApp conversations / month
              </label>
              <span
                data-testid="roi-whatsapp-count"
                className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-sm font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
              >
                {whatsappConversationsPerMonth} chats
              </span>
            </div>
            <input
              id="roi-whatsapp-slider"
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
                    bookingConversionPct,
                    avgCallMinutes,
                  }),
                );
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-emerald-600"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>0 / mo</span>
              <span>
                ~{dailyWhatsappApprox}/day · {roi.whatsappSharePct}% of total
              </span>
              <span>400 / mo</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="roi-conversion-slider"
                className="text-sm font-medium text-foreground"
              >
                Enquiries converting to booked visits
              </label>
              <span
                data-testid="roi-recovered-visits"
                className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary"
              >
                {bookingConversionPct}% ({roi.recoveredAppointments} visits)
              </span>
            </div>
            <input
              id="roi-conversion-slider"
              type="range"
              min={10}
              max={60}
              step={1}
              value={bookingConversionPct}
              onChange={(e) => {
                const value = Number(e.target.value);
                setActivePreset(null);
                setBookingConversionPct(value);
                markInteracted(
                  calculateClinicRoi({
                    avgConsultationFee,
                    missedCallsPerMonth,
                    whatsappConversationsPerMonth,
                    bookingConversionPct: value,
                    avgCallMinutes,
                  }),
                );
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>10% conservative</span>
              <span>25% clinic avg</span>
              <span>60% high intent</span>
            </div>
          </div>

          {/* Call length toggle — directly adjusts voice runtime cost */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5 text-primary" />
              Avg AI phone call length
            </span>
            <div
              className="inline-flex rounded-lg border border-border bg-card p-0.5"
              role="group"
              aria-label="Average AI call length"
            >
              {CALL_DURATION_OPTIONS.map((mins) => {
                const selected = avgCallMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setActivePreset(null);
                      setAvgCallMinutes(mins);
                      markInteracted(
                        calculateClinicRoi({
                          avgConsultationFee,
                          missedCallsPerMonth,
                          whatsappConversationsPerMonth,
                          bookingConversionPct,
                          avgCallMinutes: mins,
                        }),
                      );
                    }}
                    className={`min-h-8 rounded-md px-2.5 font-mono text-xs font-medium transition-colors ${
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live itemized monthly cost breakdown */}
          <div className="rounded-lg border border-border/80 bg-card p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium text-foreground">Estimated monthly Mirai cost</p>
              <p
                data-testid="roi-monthly-cost"
                className="font-mono text-sm font-semibold text-primary"
              >
                {formatInr(roi.monthlyTechCost)} / mo
              </p>
            </div>
            <dl className="mt-2.5 space-y-1.5 border-t border-border/60 pt-2.5 text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <dt>Platform &amp; staff portal (fixed)</dt>
                <dd data-testid="roi-platform-cost" className="font-mono text-foreground">
                  {formatInr(roi.platformCost)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>
                  Phone Voice AI ({roi.missedCallsPerMonth} calls × {roi.avgCallMinutes} min @ ₹
                  {VOICE_RATE_PER_MINUTE_INR}/min)
                </dt>
                <dd data-testid="roi-voice-cost" className="font-mono text-foreground">
                  {formatInr(roi.voiceRuntimeCost)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>
                  WhatsApp AI chats &amp; voice notes ({roi.whatsappConversationsPerMonth} chats @ ₹
                  {WHATSAPP_COST_PER_CONVERSATION_INR.toFixed(2)}/chat)
                </dt>
                <dd data-testid="roi-whatsapp-cost" className="font-mono text-foreground">
                  {formatInr(roi.whatsappCost)}
                </dd>
              </div>
            </dl>
            <p className="mt-2.5 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
              Inbound WhatsApp chats cost ~₹0.15 each in AI tokens — vs. ₹15,000–₹25,000/mo for an
              extra evening or Sunday receptionist shift.
            </p>
          </div>
        </div>

        {/* Real-time calculated outputs */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-primary/35 bg-primary/5 p-5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-primary">
                <TrendingUp className="h-4 w-4" />
                Net monthly incremental profit
              </span>
              <span
                data-testid="roi-percentage"
                className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
              >
                {roi.roiPercentage.toLocaleString("en-IN")}% ROI ({roi.roiMultiple}×)
              </span>
            </div>
            <p
              data-testid="roi-net-profit"
              className="mt-2 font-mono text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            >
              {formatInr(roi.netMonthlyProfit)}
              <span className="ml-1.5 text-sm font-normal text-muted-foreground">/ month</span>
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              After subtracting{" "}
              <strong className="font-medium text-foreground">
                {formatInr(roi.monthlyTechCost)}
              </strong>{" "}
              estimated monthly Mirai cost ·{" "}
              <strong data-testid="roi-annual-profit" className="font-medium text-foreground">
                {formatInr(roi.annualNetProfit)} / year
              </strong>{" "}
              net upside.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <IndianRupee className="h-3.5 w-3.5 text-primary" />
              Gross revenue recovered
            </p>
            <p data-testid="roi-gross-revenue" className="mt-1.5 font-mono text-2xl font-semibold">
              {formatInr(roi.grossRevenueProtected)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {roi.recoveredAppointments} booked visits × {formatInr(avgConsultationFee)} (from{" "}
              {roi.totalConversationsPerMonth} enquiries)
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4">
            <p className="text-xs font-medium text-muted-foreground">Cost per recovered patient</p>
            <p
              data-testid="roi-cost-per-patient"
              className="mt-1.5 font-mono text-2xl font-semibold"
            >
              {formatInr(roi.costPerPatient)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {formatInr(roi.monthlyTechCost)} ÷ {roi.recoveredAppointments} recovered visits
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">Monthly break-even point</p>
              <p
                data-testid="roi-breakeven"
                className="font-mono text-sm font-semibold text-primary"
              >
                {roi.breakevenVisits} {roi.breakevenVisits === 1 ? "consultation" : "consultations"}
              </p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Recovering just {roi.breakevenVisits}{" "}
              {roi.breakevenVisits === 1 ? "patient visit" : "patient visits"} per month covers your{" "}
              {formatInr(roi.monthlyTechCost)} monthly Mirai cost — every booking after that is pure
              incremental clinic profit.
            </p>
          </div>

          {/* Research-backed Phone vs. WhatsApp channel split visual */}
          <div className="rounded-xl border border-border bg-background/70 p-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">
                Monthly conversation mix:{" "}
                <span data-testid="roi-total-conversations" className="font-mono text-primary">
                  {roi.totalConversationsPerMonth} enquiries
                </span>
              </p>
              {!isNearTypicalSplit && (
                <button
                  type="button"
                  onClick={applyTypicalSplit}
                  className="text-[11px] font-medium text-primary underline underline-offset-2 hover:text-primary/80"
                >
                  Apply typical 40/60 split
                </button>
              )}
            </div>

            <div
              className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-secondary"
              aria-hidden="true"
            >
              <div
                className="bg-primary transition-all"
                style={{ width: `${roi.phoneSharePct}%` }}
              />
              <div
                className="bg-emerald-500 transition-all"
                style={{ width: `${roi.whatsappSharePct}%` }}
              />
            </div>

            <div
              data-testid="roi-channel-split"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs"
            >
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Phone calls: {roi.missedCallsPerMonth} ({roi.phoneSharePct}%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                WhatsApp: {roi.whatsappConversationsPerMonth} ({roi.whatsappSharePct}%)
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              2026 Indian clinic benchmark: blended clinics average{" "}
              <strong className="font-medium text-foreground">~40% phone calls (70/mo)</strong> and{" "}
              <strong className="font-medium text-foreground">~60% WhatsApp (105/mo)</strong>{" "}
              across 175 enquiries — ranging from ~53% calls in General/Gynaec (Google Maps callers)
              to ~65%+ WhatsApp in Derm &amp; Aesthetic clinics.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
