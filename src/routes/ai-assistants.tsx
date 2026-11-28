import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  ExternalLink,
  Globe,
  Plug,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { LeadForm } from "@/components/LeadForm";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";

const PAGE_PATH = "/ai-assistants";
const PAGE_URL = `https://conversationalaistudio.online${PAGE_PATH}`;
const PAGE_TITLE = "AI Assistant Booking (ChatGPT, Claude & Gemini) | Mira";
const PAGE_DESCRIPTION =
  "Make your clinic discoverable and bookable directly inside ChatGPT, Claude, and Gemini. Powered by our live MCP server and OpenAPI integration — requests land in your staff portal to confirm.";

const INTRO_VIDEO_URL =
  "https://docs.google.com/videos/d/1ievL2tg1-HGOD01R9MJFWzPOwdy9vzqtq-xGJEVtqvQ/play?usp=sharing";

const ENDPOINTS = [
  {
    label: "Remote MCP Server",
    hint: "Claude, ChatGPT Connectors & MCP-compatible AI agents",
    url: "https://conversationalaistudio.online/api/public/mcp",
  },
  {
    label: "OpenAPI 3.1 Spec",
    hint: "ChatGPT Actions, Custom GPTs & Gemini extensions",
    url: "https://conversationalaistudio.online/api/public/openapi.json",
  },
  {
    label: "AI Directory (llms.txt)",
    hint: "Machine-readable clinic directory & booking instructions",
    url: "https://conversationalaistudio.online/llms.txt",
  },
] as const;

const MCP_TOOLS = [
  {
    name: "search_clinics",
    description: "Finds participating clinics by name, city, locality, or specialty.",
  },
  {
    name: "get_clinic_details",
    description: "Reads your approved doctors, consultation fees, hours, address, and FAQs.",
  },
  {
    name: "book_clinic_appointment",
    description: "Submits a structured appointment request straight to your clinic staff portal.",
  },
] as const;

const STEPS = [
  {
    n: "1",
    t: "Patient asks ChatGPT, Claude, or Gemini",
    d: "They ask about your doctors, consultation fees, timings, or request an appointment right inside their favorite AI assistant.",
  },
  {
    n: "2",
    t: "AI reads your approved clinic details",
    d: "Through our live MCP server and OpenAPI spec, the assistant fetches accurate timings, fees, and directions — never guessing and never giving medical advice.",
  },
  {
    n: "3",
    t: "Request lands in your staff portal",
    d: "The booking request arrives in the same portal as your WhatsApp, phone, and website enquiries — tagged by source (ChatGPT, Claude, Gemini) for your staff to confirm.",
  },
] as const;

const HIGHLIGHTS = [
  {
    icon: Clock3,
    t: "Always up to date",
    d: "Update a doctor's timings or consultation fee once in your dashboard — ChatGPT, Claude, and Gemini see the change immediately.",
  },
  {
    icon: CalendarCheck,
    t: "Staff stay in full control",
    d: "AI assistants submit appointment requests, never unverified bookings. Your reception team confirms every slot directly with the patient.",
  },
  {
    icon: Stethoscope,
    t: "Works with your other channels",
    d: "Runs alongside WhatsApp, phone calls, and your website chat so every enquiry flows into one simple staff portal.",
  },
  {
    icon: ShieldCheck,
    t: "Healthcare-safe by design",
    d: "Only clinic-approved logistics (hours, doctors, fees, directions) are exposed. Clinical questions are deferred to your doctors.",
  },
] as const;

const SAMPLE_CHAT = [
  {
    from: "patient" as const,
    name: "Patient",
    text: "Check Aura Health Clinic's timings for tomorrow evening and request a 6 PM slot with Dr. Anika Rao.",
  },
  {
    from: "ai" as const,
    name: "ChatGPT / Claude / Gemini",
    tool: "get_clinic_details",
    text: "Aura Health Clinic is open tomorrow 5:00 PM – 8:00 PM. Dr. Anika Rao (Family Medicine) consults at ₹600. May I have your name and phone number to submit the 6 PM request?",
  },
  {
    from: "patient" as const,
    name: "Patient",
    text: "Priya Deshmukh, +91 98XXX XXXXX.",
  },
  {
    from: "ai" as const,
    name: "ChatGPT / Claude / Gemini",
    tool: "book_clinic_appointment",
    text: "Done — I've sent your 6:00 PM request with Dr. Anika Rao to Aura Health Clinic's front desk. Their team will confirm directly on your phone number.",
  },
] as const;

const FAQS = [
  {
    q: "Do we need any technical knowledge to set this up?",
    a: "No. Once we set up your clinic details for WhatsApp, phone, or website, your clinic is automatically ready for AI assistants like ChatGPT, Claude, and Gemini.",
  },
  {
    q: "How do we know when a request came from ChatGPT, Claude, or Gemini?",
    a: "Every appointment request in your staff portal displays its source channel (WhatsApp, Phone, Website, ChatGPT, Claude, or Gemini) alongside the patient's name, phone, doctor, and preferred time.",
  },
  {
    q: "Can AI assistants confirm appointments without asking our staff?",
    a: "No. Just like our WhatsApp, phone, and website channels, AI assistants only submit appointment requests. Your team reviews and confirms every booking.",
  },
  {
    q: "Can developers or power users connect directly to the MCP server?",
    a: "Yes. Our Streamable HTTP MCP endpoint (/api/public/mcp) and OpenAPI 3.1 spec (/api/public/openapi.json) are live and can be added to Claude, ChatGPT Connectors, Custom GPTs, or any MCP-compatible agent.",
  },
] as const;

export const Route = createFileRoute("/ai-assistants")({
  staticData: { sitemap: true, sitemapPriority: 0.8 },
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:url", content: PAGE_URL },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.a },
          })),
        }),
      },
    ],
  }),
  component: AiAssistantsPage,
});

function CopyUrlButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 shrink-0 gap-1.5 text-xs"
      onClick={() => void handleCopy()}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

function AiAssistantsPage() {
  return (
    <div className="min-h-screen">
      <PublicSiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          AI assistants · ChatGPT, Claude &amp; Gemini
        </p>
        <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-[1.1] sm:text-5xl">
          Let Patients Book Your Clinic Inside ChatGPT, Claude &amp; Gemini
        </h1>
        <p className="mt-6 max-w-3xl text-lg text-muted-foreground">
          Patients are increasingly asking AI assistants to find nearby clinics, check consultation
          fees, and book appointments. With our live MCP &amp; OpenAPI integration, your clinic
          answers those enquiries accurately 24/7 — and every request lands in your staff portal.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg" className="min-h-11">
            <a href="#clinic-setup">
              Connect my clinic
              <ArrowRight className="h-4 w-4" />
            </a>
          </Button>
          <Button asChild variant="outline" size="lg" className="min-h-11">
            <Link to="/web-agent">
              <Globe className="h-4 w-4" />
              See the live clinic demo
            </Link>
          </Button>
        </div>

        {/* INTRO VIDEO */}
        <section aria-labelledby="intro-video" className="mt-12">
          <h2 id="intro-video" className="sr-only">
            How AI assistant booking works
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <div className="relative aspect-video w-full bg-muted">
              <iframe
                src={INTRO_VIDEO_URL}
                title="How patients book clinic appointments through ChatGPT, Claude & Gemini"
                loading="lazy"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full border-0"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm">
              <p className="text-muted-foreground">
                See how a patient books an appointment from an AI chat in under a minute.
              </p>
              <a
                href={INTRO_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                Open video in new tab
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section aria-labelledby="how-it-works" className="mt-16">
          <h2 id="how-it-works" className="text-2xl font-semibold sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="min-w-0 border-t border-border pt-4">
                <p className="font-mono text-xs text-primary">Step {step.n}</p>
                <h3 className="mt-2 font-medium">{step.t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* SAMPLE CONVERSATION */}
        <section aria-labelledby="preview" className="mt-16">
          <h2 id="preview" className="text-2xl font-semibold sm:text-3xl">
            What a booking inside an AI assistant looks like
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            An illustrative conversation in ChatGPT, Claude, or Gemini connected to our MCP server
            using the fictional Aura Health Clinic sample.
          </p>
          <figure className="mx-auto mt-6 w-full max-w-xl rounded-2xl border border-border bg-card p-4 sm:p-5">
            <figcaption className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">AI Assistant · MCP Connected</p>
                  <p className="text-xs text-muted-foreground">
                    ChatGPT, Claude, or Gemini · fictional sample
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-primary">
                Live flow
              </span>
            </figcaption>
            <ol className="mt-4 space-y-3">
              {SAMPLE_CHAT.map((message, index) => (
                <li
                  key={index}
                  className={
                    message.from === "patient"
                      ? "ml-8 rounded-lg bg-secondary px-3.5 py-2.5"
                      : "mr-8 rounded-lg border border-border bg-background px-3.5 py-2.5"
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                      {message.name}
                    </p>
                    {"tool" in message && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] text-primary">
                        MCP · {message.tool}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed">{message.text}</p>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        {/* HIGHLIGHTS */}
        <section aria-labelledby="highlights" className="mt-16">
          <h2 id="highlights" className="text-2xl font-semibold sm:text-3xl">
            Built for clinics, ready for AI discovery
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {HIGHLIGHTS.map(({ icon: Icon, t, d }) => (
              <div key={t} className="min-w-0 rounded-xl border border-border bg-card/60 p-5">
                <Icon className="h-5 w-5 text-primary" />
                <h3 className="mt-3 font-medium">{t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CONNECT / TECHNICAL ENDPOINTS */}
        <section
          aria-labelledby="connect"
          className="mt-16 rounded-2xl border border-border bg-card/50 p-5 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Plug className="h-5 w-5" />
            </span>
            <div>
              <h2 id="connect" className="text-xl font-semibold sm:text-2xl">
                Connect directly from Claude, ChatGPT, or any MCP client
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste our live Streamable HTTP MCP URL into Claude or ChatGPT Connectors, or import
                the OpenAPI spec into Custom GPTs and agent workflows.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {ENDPOINTS.map((endpoint) => (
              <div
                key={endpoint.label}
                className="flex flex-col gap-2 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{endpoint.label}</p>
                  <p className="text-xs text-muted-foreground">{endpoint.hint}</p>
                  <code className="mt-1.5 block truncate font-mono text-xs text-primary">
                    {endpoint.url}
                  </code>
                </div>
                <CopyUrlButton url={endpoint.url} />
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Available MCP tools
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {MCP_TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-xl border border-border bg-background/80 p-3.5"
                >
                  <code className="font-mono text-xs font-semibold text-primary">{tool.name}</code>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {tool.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq" className="mt-16">
          <h2 id="faq" className="text-2xl font-semibold sm:text-3xl">
            Frequently asked questions
          </h2>
          <div className="mt-6 divide-y divide-border border-y border-border">
            {FAQS.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-left font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-3xl pb-4 text-sm text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* LEAD FORM */}
        <section id="clinic-setup" aria-labelledby="clinic-enquiry" className="mt-16 scroll-mt-8">
          <h2 id="clinic-enquiry" className="text-2xl font-semibold sm:text-3xl">
            Make your clinic bookable on AI assistants
          </h2>
          <p className="mt-1 mb-4 max-w-3xl text-sm text-muted-foreground">
            Share your clinic details and we&apos;ll configure your assistant across WhatsApp,
            phone, website, and AI assistants (ChatGPT, Claude &amp; Gemini) — done for you.
          </p>
          <LeadForm
            businessPlaceholder="e.g. dental clinic, pediatric clinic"
            submitLabel="Request my free demo"
          />
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
