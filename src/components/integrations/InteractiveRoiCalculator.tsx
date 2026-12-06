import { useState } from "react";
import { Calculator, IndianRupee, TrendingUp } from "lucide-react";

export const MONTHLY_TECH_COST_INR = 1605;

export type RoiCalculation = {
  avgConsultationFee: number;
  recoveredAppointments: number;
  monthlyTechCost: number;
  grossRevenueProtected: number;
  netMonthlyProfit: number;
  roiPercentage: number;
  costPerPatient: number;
  breakevenVisits: number;
};

export function calculateClinicRoi(
  avgConsultationFee: number,
  recoveredAppointments: number,
): RoiCalculation {
  const grossRevenueProtected = avgConsultationFee * recoveredAppointments;
  const netMonthlyProfit = grossRevenueProtected - MONTHLY_TECH_COST_INR;
  const roiPercentage = Math.round((netMonthlyProfit / MONTHLY_TECH_COST_INR) * 100);
  const costPerPatient = Math.round(MONTHLY_TECH_COST_INR / recoveredAppointments);
  const breakevenVisits = Math.ceil(MONTHLY_TECH_COST_INR / avgConsultationFee);

  return {
    avgConsultationFee,
    recoveredAppointments,
    monthlyTechCost: MONTHLY_TECH_COST_INR,
    grossRevenueProtected,
    netMonthlyProfit,
    roiPercentage,
    costPerPatient,
    breakevenVisits,
  };
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function InteractiveRoiCalculator({
  eyebrow = "Interactive Clinic ROI Calculator",
  heading = "See how much missed-call revenue Mirai protects each month",
  subtitle = "Adjust your average consultation fee and missed after-hours or busy-hour appointments recovered per month.",
}: {
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
}) {
  const [avgConsultationFee, setAvgConsultationFee] = useState(750);
  const [recoveredAppointments, setRecoveredAppointments] = useState(37);

  const roi = calculateClinicRoi(avgConsultationFee, recoveredAppointments);

  return (
    <section
      aria-labelledby="roi-calculator-heading"
      className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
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

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        {/* Sliders */}
        <div className="space-y-6 rounded-xl border border-border bg-background/70 p-5">
          <div className="space-y-2.5">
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
              max={2000}
              step={50}
              value={avgConsultationFee}
              onChange={(e) => setAvgConsultationFee(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>₹300</span>
              <span>₹750 default</span>
              <span>₹2,000</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="roi-visits-slider" className="text-sm font-medium text-foreground">
                Recovered appointments / month
              </label>
              <span className="rounded-full bg-primary/10 px-3 py-1 font-mono text-sm font-semibold text-primary">
                {recoveredAppointments} visits
              </span>
            </div>
            <input
              id="roi-visits-slider"
              type="range"
              min={10}
              max={100}
              step={1}
              value={recoveredAppointments}
              onChange={(e) => setRecoveredAppointments(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>10 / mo</span>
              <span>37 default</span>
              <span>100 / mo</span>
            </div>
          </div>

          <div className="rounded-lg border border-border/80 bg-card p-3.5 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              Estimated monthly tech cost: {formatInr(MONTHLY_TECH_COST_INR)} / month
            </p>
            <p className="mt-1 leading-relaxed">
              Includes ₹750 platform + ₹840 voice runtime (70 two-minute calls) + ₹15 WhatsApp
              messaging tokens.
            </p>
          </div>
        </div>

        {/* Real-time calculated outputs */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-primary">
                <TrendingUp className="h-4 w-4" />
                Net monthly incremental profit
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
                {roi.roiPercentage.toLocaleString("en-IN")}% ROI
              </span>
            </div>
            <p
              data-testid="roi-net-profit"
              className="mt-2 font-mono text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            >
              {formatInr(roi.netMonthlyProfit)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              After subtracting {formatInr(roi.monthlyTechCost)} estimated monthly AI &amp; voice
              cost.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <IndianRupee className="h-3.5 w-3.5 text-primary" />
              Gross revenue protected
            </p>
            <p data-testid="roi-gross-revenue" className="mt-1.5 font-mono text-2xl font-semibold">
              {formatInr(roi.grossRevenueProtected)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {recoveredAppointments} recovered visits × {formatInr(avgConsultationFee)}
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
              Effective acquisition &amp; answering cost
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
              {roi.breakevenVisits === 1 ? "patient visit" : "patient visits"} per month pays for
              your 24/7 voice &amp; WhatsApp front desk.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
