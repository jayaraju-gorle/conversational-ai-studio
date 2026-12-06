import { Link } from "@tanstack/react-router";
import { ArrowRight, Globe, MessageCircle, PhoneCall, Sparkles } from "lucide-react";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";
import { trackDemoInteraction } from "@/lib/analytics";

export function OmnichannelGrid({
  sourcePage = "/integrations",
  eyebrow = "4 Native Patient Touchpoints",
  heading = "One 24/7 front desk across phone, WhatsApp, web & AI",
  subtitle = "Patients reach your clinic however they prefer. Every conversation stays synchronized and routes confirmed requests to your front-desk team.",
}: {
  sourcePage?: string;
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
}) {
  return (
    <section aria-labelledby="omnichannel-grid-heading" className="space-y-6">
      <div className="max-w-3xl space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h2
          id="omnichannel-grid-heading"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          {heading}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PhoneCall className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">Inbound Phone Line</h3>
            <p className="mt-1 font-mono text-xs font-medium text-primary">
              Live Demo: {PHONE_ASSISTANT_DISPLAY}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Natural voice answering with zero busy rings. Answers doctor timings, consultation
              fees, clinic directions, and captures appointment requests 24/7.
            </p>
          </div>
          <a
            href={PHONE_ASSISTANT_URL}
            onClick={() => trackDemoInteraction({ channel: "phone", sourcePage })}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Call live voice demo
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MessageCircle className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">WhatsApp Text &amp; Voice Notes</h3>
            <p className="mt-1 font-mono text-xs font-medium text-primary">
              Live Demo: +91 6302392274 · Message &ldquo;TRY AURA&rdquo;
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Two-way text chat and audio voice-note understanding so patients can message after
              hours or send voice notes in natural speech.
            </p>
          </div>
          <a
            href={WHATSAPP_ASSISTANT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDemoInteraction({ channel: "whatsapp", sourcePage })}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Try WhatsApp demo
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Globe className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">Web Widget</h3>
            <p className="mt-1 font-mono text-xs font-medium text-primary">
              Live Simulator: /web-agent
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              In-browser voice and text assistant embedded on your clinic&apos;s website or hosted
              booking page — answers visitors instantly without forms or queues.
            </p>
          </div>
          <Link
            to="/web-agent"
            onClick={() => trackDemoInteraction({ channel: "web", sourcePage })}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Open web simulator
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs">
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">AI Assistant Discovery</h3>
            <p className="mt-1 font-mono text-xs font-medium text-primary">
              ChatGPT, Claude, Gemini &amp; AI Agents
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Direct patient booking inquiries via ChatGPT, Gemini, and MCP-compatible AI agents
              reading your clinic&apos;s verified hours, doctors, and fees.
            </p>
          </div>
          <Link
            to="/ai-assistants"
            onClick={() => trackDemoInteraction({ channel: "ai", sourcePage })}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Explore AI discovery
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
