import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Globe,
  HeartPulse,
  Languages,
  Layers,
  MapPin,
  MessageCircle,
  Mic,
  Moon,
  Phone,
  PhoneMissed,
  Rocket,
  ShieldCheck,
  Siren,
  Sparkles,
  Stethoscope,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import { LeadForm } from "@/components/LeadForm";
import { PublicSiteFooter, PublicSiteHeader } from "@/components/PublicSiteChrome";
import { Button } from "@/components/ui/button";
import {
  PHONE_ASSISTANT_DISPLAY,
  PHONE_ASSISTANT_URL,
  WHATSAPP_ASSISTANT_URL,
} from "@/lib/flo-voice";

const TITLE = "Conversational Doctor Appointment Booking for Clinics | Mirai";
const DESCRIPTION =
  "24/7 conversational doctor appointment booking for clinics across WhatsApp, phone, web & AI assistants (ChatGPT, Gemini). Staff confirm every slot.";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://conversationalaistudio.online/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "https://conversationalaistudio.online/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": "https://conversationalaistudio.online/#website",
              url: "https://conversationalaistudio.online/",
              name: "Conversational Flows Studio",
              alternateName: ["Conversational AI Studio", "conversationalaistudio.online"],
              description:
                "24/7 conversational doctor appointment booking for clinics across phone, WhatsApp, website chat, and AI assistants (ChatGPT, Claude & Gemini).",
              inLanguage: "en",
              publisher: { "@id": "https://conversationalaistudio.online/#organization" },
            },
            {
              "@type": "ProfessionalService",
              "@id": "https://conversationalaistudio.online/#organization",
              name: "Conversational Flows Studio",
              alternateName: ["Conversational AI Studio", "conversationalaistudio.online"],
              url: "https://conversationalaistudio.online",
              sameAs: [
                "https://www.facebook.com/miraiclinicai",
                "https://www.instagram.com/miraiclinicai/",
              ],
              description:
                "Done-for-you 24/7 conversational doctor appointment booking platform for clinics across phone, WhatsApp, website, and AI assistants.",
            },
            {
              "@type": "SoftwareApplication",
              "@id": "https://conversationalaistudio.online/#software",
              name: "Mirai — Conversational Doctor Appointment Booking for Clinics",
              applicationCategory: "HealthApplication",
              operatingSystem: "Web, WhatsApp, Phone, ChatGPT, Claude, Gemini",
              url: "https://conversationalaistudio.online/",
              description:
                "A conversational appointment booking assistant for clinics and doctors that answers patient calls, WhatsApp messages, web chats, and AI assistant queries 24/7 while clinic staff confirm every booking.",
              featureList: [
                "24/7 conversational doctor appointment booking",
                "WhatsApp appointment booking with voice notes",
                "AI phone answering and virtual receptionist",
                "Website chat and voice booking widget",
                "ChatGPT, Claude & Gemini booking via live MCP server",
                "Unified clinic staff confirmation portal",
              ],
              provider: { "@id": "https://conversationalaistudio.online/#organization" },
            },
            {
              "@type": "FAQPage",
              "@id": "https://conversationalaistudio.online/#faq",
              mainEntity: FAQS.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              })),
            },
          ],
        }),
      },
    ],
  }),
  component: Index,
});

function openAssistant() {
  const toggle = document.querySelector<HTMLButtonElement>("[data-site-assistant-toggle]");
  if (toggle && toggle.getAttribute("aria-label") !== "Close chat") toggle.click();
}

const PAINS = [
  {
    icon: Sun,
    t: "The morning OPD rush",
    d: "Your front desk is checking patients in while the phone keeps ringing. Callers hang up — and book elsewhere.",
  },
  {
    icon: Moon,
    t: "After-hours enquiries",
    d: "Parents message at 11 pm and call before you open. Without a reply, those appointments are lost.",
  },
  {
    icon: PhoneMissed,
    t: "Repetitive questions",
    d: "“What are the doctor's timings?” “What's the fee?” “Where are you located?” — dozens of times a day.",
  },
] as const;

const CHANNELS = [
  {
    icon: MessageCircle,
    title: "WhatsApp",
    text: "Patients message your WhatsApp number any time. Mirai replies instantly, understands voice notes, and books requests.",
    action: { label: "Try on WhatsApp", href: WHATSAPP_ASSISTANT_URL, external: true },
  },
  {
    icon: Globe,
    title: "Website chat & voice",
    text: "A chat bubble on your clinic website. Visitors type or talk — no app download, works on any phone browser.",
    action: { label: "See it on a website", to: "/web-agent" as const },
  },
  {
    icon: Phone,
    title: "Phone line",
    text: "Mirai picks up your clinic calls in a natural voice — during the rush and after hours — and takes appointment requests.",
    action: { label: `Call ${PHONE_ASSISTANT_DISPLAY}`, href: PHONE_ASSISTANT_URL },
  },
  {
    icon: Sparkles,
    title: "AI assistants",
    text: "Patients on ChatGPT, Claude, or Gemini can check your doctor timings and fees and request appointments directly via our live MCP integration.",
    action: { label: "See AI integration", to: "/ai-assistants" as const },
  },
] as const;

const HANDLES = [
  {
    icon: CalendarCheck,
    t: "Appointment requests",
    d: "Collects patient name, phone, doctor and preferred slot.",
  },
  { icon: Clock3, t: "Doctor timings", d: "Shares each doctor's days and consulting hours." },
  { icon: Wallet, t: "Consultation fees", d: "Answers fee questions from your approved list." },
  { icon: MapPin, t: "Directions", d: "Sends your address and Google Maps link." },
  {
    icon: Layers,
    t: "One memory, four channels",
    d: "Same approved timings, fees and history across WhatsApp, web, phone and AI assistants.",
  },
  {
    icon: Siren,
    t: "Emergency safe",
    d: "Directs emergencies to 108 — never gives medical advice.",
  },
] as const;

const STEPS = [
  {
    n: "1",
    t: "Submit your clinic details (2 mins)",
    d: "Click Start my pilot and enter your clinic name, phone, opening hours, doctors, and consultation fees.",
  },
  {
    n: "2",
    t: "Your clinic portal opens immediately",
    d: "Your private admin and staff portal is ready right away while our team verifies your clinic and approves your live AI assistant.",
  },
  {
    n: "3",
    t: "Go live across 4 channels",
    d: "Patients check timings, fees, and request slots 24/7 on WhatsApp, website, phone, and AI assistants — your team confirms every booking.",
  },
] as const;

const FAQS = [
  {
    q: "What is conversational doctor appointment booking for clinics?",
    a: "Conversational doctor appointment booking lets patients check doctor timings, consultation fees, and request clinic appointments naturally by voice or chat — over phone calls, WhatsApp, your clinic website, or AI assistants like ChatGPT and Gemini — 24/7 without filling long forms or waiting on hold.",
  },
  {
    q: "Does Mirai confirm appointments by itself?",
    a: "No. Mirai collects the request — patient name, phone, doctor and preferred time — and your staff confirm it. A request is never presented to the patient as a confirmed booking.",
  },
  {
    q: "Can we keep our existing clinic number and WhatsApp?",
    a: "Yes. For phone calls, your existing clinic number can forward busy, unanswered, or after-hours calls to Mirai. For WhatsApp, you can keep using your WhatsApp Business app as usual and set an Away Message with a one-tap link to your 24/7 assistant (or connect a dedicated WhatsApp Business API number).",
  },
  {
    q: "How do patients book through ChatGPT, Claude, or Gemini?",
    a: "Your clinic is connected to our live MCP server and OpenAPI integration. When patients ask ChatGPT, Claude, or Gemini about your doctors, timings, or fees, the assistant reads your approved details and sends appointment requests straight to your staff portal.",
  },
  {
    q: "Will it give medical advice?",
    a: "No. Mirai only answers logistics from your approved information — timings, fees, directions and preparation notes. Symptoms and treatment questions go to your doctors; emergencies are directed to 108.",
  },
  {
    q: "Does it replace my receptionist?",
    a: "No — it supports them. Mirai handles repetitive calls and messages during rush hours and after closing, so your team can focus on patients at the clinic.",
  },
  {
    q: "How do we update timings or fees?",
    a: "Tell us, or update them in your clinic dashboard. All four channels use the new information on the next conversation.",
  },
] as const;

function Index() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <PublicSiteHeader />

      <main>
        {/* HERO */}
        <section className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_60%_at_70%_0%,hsl(var(--primary)/0.18),transparent_70%)]"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-8 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12 lg:pb-20">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Stethoscope className="h-3.5 w-3.5" />
                Built for clinics &amp; doctors
              </p>
              <h1 className="mt-5 text-[2.1rem] font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                <span className="text-primary">Conversational doctor appointment booking</span> for
                clinics — 24/7 on WhatsApp, phone, web &amp; AI.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Mirai brings 24/7 conversational appointment booking to your clinic across WhatsApp,
                website chat, phone calls, and AI assistants (ChatGPT, Claude &amp; Gemini) —
                sharing doctor timings and fees and capturing booking requests for your staff to
                confirm.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 text-base">
                  <Link to="/start-pilot">
                    <Rocket className="h-4 w-4" />
                    Start my pilot
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 text-base">
                  <Link to="/web-agent">
                    <Globe className="h-4 w-4" />
                    See the live demo
                  </Link>
                </Button>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Have questions or want our team to set it up for you?{" "}
                <a
                  href="#contact-us"
                  className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                >
                  Contact us
                </a>
              </p>
              <ul className="mt-5 grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
                {[
                  "2-minute self-serve setup",
                  "Clinic portal ready right away",
                  "Staff confirm every booking",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <HeroConversation />
          </div>

          {/* Channel strip */}
          <div className="border-y border-border bg-card/40">
            <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-border px-2 sm:grid-cols-4 sm:divide-y-0 sm:px-6">
              {[
                { icon: MessageCircle, t: "WhatsApp" },
                { icon: Globe, t: "Website" },
                { icon: Phone, t: "Phone calls" },
                { icon: Sparkles, t: "ChatGPT, Claude & Gemini" },
              ].map(({ icon: Icon, t }) => (
                <div
                  key={t}
                  className="flex flex-col items-center gap-1.5 px-2 py-4 text-center sm:flex-row sm:justify-center sm:gap-2.5"
                >
                  <Icon className="h-5 w-5 shrink-0 text-primary" />
                  <span className="text-xs font-medium sm:text-sm">{t}</span>
                  <span className="hidden text-xs text-muted-foreground lg:inline">
                    · 24/7
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-20 px-4 py-16 sm:space-y-24 sm:px-6 sm:py-20">
          {/* PROBLEM */}
          <section aria-labelledby="pains">
            <SectionEyebrow>The problem</SectionEyebrow>
            <h2 id="pains" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Every unanswered call is a patient who books somewhere else.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {PAINS.map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-xl border border-border bg-card/60 p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold">{t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
                </div>
              ))}
            </div>
          </section>

          {/* CHANNELS */}
          <section aria-labelledby="channels">
            <SectionEyebrow>The solution</SectionEyebrow>
            <h2 id="channels" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              One assistant. Four channels. Always on.
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Patients reach your clinic however they like — WhatsApp, website, phone, or AI
              assistants like ChatGPT, Claude, and Gemini — with the same doctor timings, fees and
              booking rules.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CHANNELS.map(({ icon: Icon, title, text, action }) => (
                <div
                  key={title}
                  className="flex flex-col rounded-xl border border-border bg-card p-6"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {text}
                  </p>
                  <Button asChild variant="outline" className="mt-5 h-11 w-full">
                    {"to" in action ? (
                      <Link to={action.to}>
                        {action.label}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <a
                        href={action.href}
                        {...("external" in action
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {action.label}
                        <ArrowRight className="h-4 w-4" />
                      </a>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </section>

          {/* WHAT MIRAI HANDLES */}
          <section
            aria-labelledby="handles"
            className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center"
          >
            <div>
              <SectionEyebrow>What Mirai handles</SectionEyebrow>
              <h2 id="handles" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                The questions your front desk answers all day.
              </h2>
              <p className="mt-3 text-muted-foreground">
                Mirai answers only from the information you approve, and hands anything clinical back
                to your doctors.
              </p>
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">No medical advice, ever.</span>{" "}
                  Symptoms and treatment questions are deferred to your doctors; emergencies are
                  directed to 108.
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {HANDLES.map(({ icon: Icon, t, d }) => (
                <div key={t} className="flex gap-3 rounded-xl border border-border bg-card/60 p-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <h3 className="font-medium">{t}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* FOR DOCTORS & MANAGERS */}
          <section
            aria-labelledby="control"
            className="grid gap-10 rounded-2xl border border-border bg-card/50 p-6 sm:p-10 lg:grid-cols-2 lg:items-center"
          >
            <div>
              <SectionEyebrow>For chief doctors &amp; clinic managers</SectionEyebrow>
              <h2 id="control" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Your team stays in control of every booking.
              </h2>
              <ul className="mt-6 space-y-4">
                {[
                  {
                    icon: BellRing,
                    t: "Requests land in a simple staff portal",
                    d: "A private link for your front desk — open it on any phone. Call, WhatsApp, confirm or cancel in one tap.",
                  },
                  {
                    icon: Users,
                    t: "See every conversation",
                    d: "Read what patients asked on phone, WhatsApp, web, and AI assistants — with timing and cost per reply.",
                  },
                  {
                    icon: HeartPulse,
                    t: "Your clinic, your rules",
                    d: "Doctors, timings, fees and instructions are yours to update whenever they change.",
                  },
                ].map(({ icon: Icon, t, d }) => (
                  <li key={t} className="flex gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-medium">{t}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{d}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                <Button asChild variant="outline" className="h-11">
                  <Link to="/admin-portal">
                    Try Admin Portal demo (Admin &amp; Staff)
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            <PortalPreview />
          </section>

          {/* HOW IT WORKS */}
          <section aria-labelledby="how">
            <SectionEyebrow>How to get started</SectionEyebrow>
            <h2 id="how" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Launch your clinic pilot in 3 simple steps.
            </h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STEPS.map(({ n, t, d }) => (
                <li key={n} className="relative rounded-xl border border-border bg-card/60 p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-mono text-sm font-bold text-primary-foreground">
                    {n}
                  </span>
                  <h3 className="mt-4 font-semibold">{t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="h-12">
                <Link to="/start-pilot">
                  <Rocket className="h-4 w-4" />
                  Start my pilot
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <a href="#contact-us">Contact us for assisted setup</a>
              </Button>
            </div>
          </section>

          {/* LIVE DEMO */}
          <section
            aria-labelledby="try"
            className="overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-10"
          >
            <SectionEyebrow>Try it yourself — right now</SectionEyebrow>
            <h2 id="try" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Talk to Mirai as a patient would.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Our live demo runs{" "}
              <span className="font-medium text-foreground">Aura Health Clinic</span> — a fictional
              clinic with made-up doctors, hours and fees. Ask about timings, fees, or request an
              appointment.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Button asChild size="lg" className="h-12">
                <a href={WHATSAPP_ASSISTANT_URL} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </Button>
              <Button size="lg" variant="outline" className="h-12" onClick={openAssistant}>
                <Mic className="h-4 w-4" />
                Chat or talk here
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <Link to="/web-agent">
                  <Globe className="h-4 w-4" />
                  Website demo
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12">
                <a href={PHONE_ASSISTANT_URL}>
                  <Phone className="h-4 w-4" />
                  Call {PHONE_ASSISTANT_DISPLAY}
                </a>
              </Button>
            </div>
          </section>

          {/* FAQ */}
          <section
            aria-labelledby="faq"
            className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
          >
            <div>
              <SectionEyebrow>Questions doctors ask us</SectionEyebrow>
              <h2 id="faq" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Frequently asked questions
              </h2>
            </div>
            <div className="divide-y divide-border rounded-xl border border-border bg-card/50">
              {FAQS.map(({ q, a }) => (
                <details
                  key={q}
                  className="group px-5 py-1 [&_summary::-webkit-details-marker]:hidden"
                >
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium">
                    {q}
                    <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* CONTACT US */}
          <section
            id="contact-us"
            aria-labelledby="contact-us-title"
            className="scroll-mt-20 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
          >
            <div>
              <span id="get-started" className="sr-only scroll-mt-20" aria-hidden="true" />
              <SectionEyebrow>Contact us</SectionEyebrow>
              <h2
                id="contact-us-title"
                className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Talk to our team — or let us set up Mirai for you.
              </h2>
              <p className="mt-3 text-muted-foreground">
                Have questions about WhatsApp, phone forwarding, EMR coexistence, or custom clinic
                workflows? Send us a message and we&apos;ll reach out promptly.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
                {[
                  "Personal walkthrough tailored to your clinic",
                  "Phone, WhatsApp, website & AI assistants — one setup",
                  "Your staff confirm every appointment",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
                <p className="font-medium text-foreground">Ready to launch your pilot right now?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Submit your clinic details directly — your portal opens immediately while our team
                  approves your live AI assistant.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/start-pilot">
                    <Rocket className="h-3.5 w-3.5" />
                    Start my pilot
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <LeadForm
                businessPlaceholder="e.g. children's clinic, dental clinic"
                submitLabel="Contact us"
              />
            </div>
          </section>

          {/* TECH TEAMS (de-emphasised) */}
          <section aria-labelledby="lab" className="border-t border-border pt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Languages className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div>
                  <h2 id="lab" className="text-sm font-medium">
                    For technical teams
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Mirai is tuned in our voice AI studio — compare speech, model and voice providers
                    with latency and cost per turn.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/demo">Studio demo</Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/playground">
                    Playground <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </section>
        </div>
      </main>

      <PublicSiteFooter />
    </div>
  );
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">{children}</p>;
}

function HeroConversation() {
  const lines: { from: "patient" | "mirai"; text: string }[] = [
    { from: "patient", text: "Hi, is the doctor available tomorrow evening? My son has a fever." },
    {
      from: "mirai",
      text: "Yes — Dr. Rao consults from 5 to 8 PM tomorrow. The fee is ₹600. Shall I request a slot?",
    },
    { from: "patient", text: "6 PM please. Name is Arjun." },
    {
      from: "mirai",
      text: "Done ✅ I've sent your 6 PM request to the clinic team. They'll confirm on this number shortly.",
    },
  ];
  return (
    <div className="mx-auto w-full max-w-sm lg:max-w-none">
      <div className="relative">
        <div className="rounded-[1.75rem] border border-border bg-card p-3 pb-6 shadow-2xl">
          <div className="flex items-center gap-3 rounded-t-2xl border-b border-border px-3 pb-3 pt-1">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">Your Clinic · Mirai</p>
              <p className="text-[11px] text-primary">online · replies instantly</p>
            </div>
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              11:42 PM
            </span>
          </div>
          <div className="space-y-2.5 px-2 py-4">
            {lines.map((line, i) => (
              <div
                key={i}
                className={line.from === "patient" ? "flex justify-end" : "flex justify-start"}
              >
                <p
                  className={
                    line.from === "patient"
                      ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground"
                      : "max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-3.5 py-2 text-sm"
                  }
                >
                  {line.text}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div className="relative z-10 -mt-4 ml-4 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs shadow-lg">
          <CalendarCheck className="h-3.5 w-3.5 text-primary" />
          New appointment request sent to staff
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Illustrative conversation
      </p>
    </div>
  );
}

function PortalPreview() {
  const requests = [
    { name: "Arjun K.", detail: "Dr. Rao · Tomorrow 6 PM", channel: "WhatsApp", status: "New" },
    { name: "Meena S.", detail: "Dr. Iyer · Sat 10:30 AM", channel: "Phone", status: "New" },
    { name: "Priya D.", detail: "Dr. Rao · Sun 11 AM", channel: "ChatGPT", status: "New" },
    { name: "Rahul P.", detail: "Dr. Rao · Today 7 PM", channel: "Website", status: "Confirmed" },
  ];
  return (
    <div className="mx-auto w-full max-w-sm rounded-2xl border border-border bg-background p-4 shadow-xl lg:max-w-none">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Staff portal</p>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
          3 new
        </span>
      </div>
      <p className="mt-1 font-semibold">Appointment requests</p>
      <ul className="mt-4 space-y-2.5">
        {requests.map((r) => (
          <li key={r.name} className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.detail}</p>
              </div>
              <span
                className={
                  r.status === "Confirmed"
                    ? "shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] text-primary"
                    : "shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px]"
                }
              >
                {r.status}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>via {r.channel}</span>
              {r.status === "New" && (
                <span className="rounded-md bg-primary px-2 py-1 font-medium text-primary-foreground">
                  Confirm
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Illustrative example</p>
    </div>
  );
}
