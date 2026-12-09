# Conversational Flows Studio

**Production:** [conversationalaistudio.online](https://conversationalaistudio.online) · **Staging:** [staging.conversationalaistudio.online](https://staging.conversationalaistudio.online)

A conversational AI platform combining **Mirai**—a done-for-you 24/7 appointment booking and reception assistant for clinics across phone, WhatsApp, website chat/voice, and external AI assistants—with a browser-based **Voice & Text Playground** for benchmarking speech-to-text (STT), language model (LLM), text-to-speech (TTS), and live speech-to-speech (S2S) stacks side by side.

Built with TanStack Start (React 19, TanStack Router, TanStack Query), Vite 8, Tailwind CSS v4, Vercel AI SDK, Drizzle ORM, Supabase, and Lovable Cloud.

---

## Core Capabilities

### 1. Mirai — Multi-Channel Clinic & Business Assistant
- **Website Chat & Live Voice**: Persistent visitor chat widget (`SiteAssistant`) with real-time speech-to-speech voice (`FloVoice`), live captions merged into the shared transcript, contact editing, and an iframe-embeddable route (`/embed/assistant`).
- **WhatsApp Assistant**: Signed webhook intake (`/api/public/whatsapp/webhook`) with durable event persistence, reply claims and deferred recovery, typing indicators, voice-note transcription, instant `AURA MAP` directions, and 24-hour Phone → WhatsApp call context notes.
- **24/7 Phone Reception (Bolna + Twilio)**: OpenAI-compatible custom LLM endpoint (`/api/public/bolna/v1/chat/completions`) and inbound caller lookup (`/api/public/bolna/caller`) with WhatsApp → phone continuity, server-owned prompts/tools, and owner-only Twilio phone number configuration. See [docs/bolna.md](docs/bolna.md) for telephony details.
- **AI Assistant Discovery & Booking (MCP & OpenAPI)**: Live Streamable HTTP MCP server (`/api/public/mcp`), OpenAPI 3.1 spec (`/api/public/openapi.json`), public clinic REST endpoints (`/api/public/clinics`), and `/llms.txt` so ChatGPT, Claude, and Gemini can discover clinics and submit appointment requests.
- **Human-in-the-Loop Staff Portal**: Mobile-friendly clinic portals (`/portal/$token`, `/admin-portal`) with QR sharing where staff review and confirm every appointment request before finalizing slots.
- **Multi-Clinic & Reference Demo**: Public channels default to the fictional **Aura Health Clinic** reference demo; configured clinics can be previewed via hidden `TRY <code>` switches or dedicated clinic booking pages (`/c/$slug`, `/web-agent`).
- **EMR Coexistence Guides**: Dedicated landing pages and ROI calculator for running Mirai alongside Indian clinic EMRs (`/integrations`, `/eka-care`, `/practo-ray`, `/healthplix`, `/virtual-receptionist`, `/whatsapp-appointment-booking`, `/ai-assistants`).
- **Admin Console (`/leads`)**: Admin-only inbox for leads and Web, Phone, and WhatsApp transcripts with shared search, activity filters, pagination, test-lead filtering, per-turn model logging (`assistant_turn_logs`), and site-wide Mirai model selection (`app_settings.flo_model`).

### 2. Conversational AI Playground & Evaluation Bench
- **Cascade Voice Mode**: Browser mic capture via Web Audio API with energy-based VAD and barge-in. LLM tokens stream in, split into sentences client-side (`SentenceChunker`), and synthesize in order via `/api/tts` (normalized to raw 24 kHz s16le PCM for `PcmPlayer`).
- **Live Speech-to-Speech Mode**: Persistent authenticated WebSocket relay (`/api/live`) for native realtime voice models.
- **Text Mode & Guest Demo**: Test LLM stacks without speech providers, or try the browser-only ephemeral `/demo` route (which shares UI/defaults with the playground without invoking paid APIs).
- **Side-by-Side Compare Mode**: Send a single spoken or typed turn to Agent A and Agent B simultaneously to compare latency, quality, and cost.
- **Custom Scenarios & Knowledge Library (`/library`)**: Create per-user personas and knowledge bases alongside immutable built-in scenarios (General, Hospital, Bank, E-commerce). Cascade turns retrieve relevant passages client-side with zero-latency BM25; live calls receive capped full knowledge.
- **Per-Turn Metrics, Currencies & History**: Measures STT time, LLM time to first token (TTFT), TTS time to first audio (TTFA), voice-to-voice delay, token counts, and estimated USD cost converted client-side via `/api/public/rates`, with timezone-aware session history.

---

## Architecture

```text
Playground (Authenticated Browser)                 Server Proxies & Relays (Keys stay server-side)
┌───────────────────────────────────────────┐
│ Cascade: Mic (VAD 16 kHz WAV) ────────────┼──▶ /api/stt  ──▶ STT provider
│   └─▶ AgentRunner ────────────────────────┼──▶ /api/llm  ──▶ LLM provider (NDJSON stream)
│         └─▶ SentenceChunker ──────────────┼──▶ /api/tts  ──▶ TTS provider (24 kHz s16le PCM)
│               └─▶ PcmPlayer ◀─────────────┘
│ Live S2S: WebSocket client ───────────────┼──▶ /api/live ──▶ Live relay (live-relay.server.ts)
└───────────────────────────────────────────┘

Mirai Multi-Channel Assistant (Public / Webhook)
┌──────────────────────┐   /api/public/assistant (+ /voice WS)   ┌───────────────────────────────┐
│ Web Widget / Embed   │────────────────────────────────────────▶│ Server-Owned Mirai Handler    │
│ WhatsApp Webhook     │─── /api/public/whatsapp/webhook ───────▶│ (instructions, clinic facts,  │
│ Bolna Phone Agent    │─── /api/public/bolna/v1 + /caller ─────▶│  booking & lead tools,        │
│ ChatGPT/Claude/Gemini│─── /api/public/mcp + /clinics ─────────▶│  turn logs) ──▶ Supabase      │
└──────────────────────┘                                         └───────────────────────────────┘
```

- **Custom Server Entry (`src/server.ts`)**: Intercepts WebSocket upgrades for `/api/live` and `/api/public/assistant/voice`, attaches runtime `waitUntil` for durable WhatsApp webhook reply draining, relaxes framing/microphone headers on `/embed/assistant`, and normalizes SSR error responses.
- **Provider-Agnostic Audio**: `/api/tts` always outputs raw 24 kHz signed 16-bit little-endian PCM so the client audio player works identically across TTS vendors.
- **Catalog & Gateway Separation**: `src/lib/catalog.ts` tracks each model's foundation vendor (`provider`) separately from its transport (`connection`, e.g. `lovable` gateway vs. direct provider API key).

---

## Supported Providers

Defined in [`src/lib/catalog.ts`](src/lib/catalog.ts) (Playground) and [`src/lib/flo-models.ts`](src/lib/flo-models.ts) (Mirai):

| Layer | Providers / Connections |
| --- | --- |
| **STT** | Lovable AI Gateway (OpenAI, Google), Deepgram, Groq, Sarvam AI, OpenAI |
| **LLM** | Lovable AI Gateway (OpenAI, Google Gemini, Anthropic), OpenAI, xAI, Groq, Sarvam AI |
| **TTS** | Lovable AI Gateway (OpenAI, Google), Deepgram, ElevenLabs, Sarvam AI, OpenAI |
| **Live S2S** | Lovable AI Gateway (`GPT Live`), with catalog definitions for Google Gemini Live and OpenAI Realtime |

### Adding a Provider
1. Add the provider and its models/pricing in `src/lib/catalog.ts`.
2. Add a provider branch in each relevant server route (`src/routes/api/stt.ts`, `llm.ts`, `tts.ts`).
3. Configure the provider's API key as a server environment variable.

---

## Project Structure

```text
.github/workflows/
  sync-to-production-staging.yml   Mirrors staging repo main → production repo staging branch
docs/
  bolna.md                         Bolna custom LLM & WhatsApp→phone continuity guide
drizzle/                           Database schema & SQL migrations
scripts/
  discover-clinics.ts              Google Places clinic discovery & outreach generator
  publish-lovable.mjs              Publishes synced Lovable production project
src/
  server.ts                        Custom server entry (WS relays, waitUntil, embed headers)
  components/
    SiteAssistant.tsx              Mirai web chat & embeddable widget
    FloVoice.tsx                   Mirai real-time browser voice controller
    WebAgentStorefront.tsx         Public clinic storefront & web assistant preview
    clinic/                        Clinic management, QR, and staff portal UI
    integrations/                  EMR coexistence & ROI calculator components
    playground/                    AgentPanel, LivePanel, MetricsStrip, SessionHistory
  lib/
    catalog.ts                     Provider/model catalog, pricing, built-in scenarios
    pipeline.ts                    Browser-orchestrated cascade AgentRunner & metrics
    sentence-chunker.ts            Streaming sentence splitter for low-latency TTS
    audio/engine.ts                AudioContext, PcmPlayer, MicCapture (VAD)
    library.ts                     Shared prompt builder & client-side BM25 retrieval
    live-relay.server.ts           Persistent WebSocket relay (Playground + Mirai voice)
    flo-models.ts                  Validated Mirai model options & turn cost math
    server/                        Server handlers (Mirai, WhatsApp, Bolna, MCP/booking, auth)
  routes/
    index.tsx                      Public homepage
    demo.tsx                       Browser-only guest playground demo
    web-agent.tsx, c.$slug.tsx     Public clinic booking & web-agent pages
    portal.$token.tsx              Clinic staff appointment confirmation portal
    admin-portal.tsx               Demo clinic admin portal
    embed.assistant.tsx            Iframe-embeddable Mirai widget
    integrations.tsx, eka-care.tsx, practo-ray.tsx, healthplix.tsx
    ai-assistants.tsx, virtual-receptionist.tsx, whatsapp-appointment-booking.tsx
    _authenticated/                Playground, Library, Businesses/Clinics, Leads/Assistant, History
    api/                           Authenticated proxies (providers, stt, llm, tts) & Bolna routes
    api/public/                    Assistant, WhatsApp webhook, Bolna aliases, MCP, OpenAPI, clinics, rates
```

See [src/routes/README.md](src/routes/README.md) for TanStack Start file-based routing conventions and [AGENTS.md](AGENTS.md) for architectural guardrails.

---

## Local Development

```bash
bun install
bun run dev        # Start Vite dev server (with live voice WebSocket plugin)
bun run test       # Run Vitest unit & integration tests
bun run lint       # Run ESLint
bun run build      # Production build (Vite + Nitro)
```

### Clinic Discovery Script (Optional)
```bash
# Dry-run preview around Kondapur, Hyderabad
GOOGLE_PLACES_API_KEY=... bun run scripts/discover-clinics.ts --limit 10

# Import discovered clinics into Supabase and generate outreach queue
GOOGLE_PLACES_API_KEY=... SUPABASE_SERVICE_ROLE_KEY=... CLINIC_OWNER_USER_ID=... \
  bun run scripts/discover-clinics.ts --limit 10 --import
```

---

## Environment Variables

### Client (`VITE_*`)
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase client connection
- `VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY`, `VITE_META_PIXEL_ID` — Optional analytics & ad conversion tracking

### Server Core & Auth
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Server auth verification and admin DB client
- `LOVABLE_API_KEY` — Lovable AI Gateway, transactional email, and connector key
- `LOVABLE_SEND_URL`, `RESEND_API_KEY` — Optional email delivery overrides
- `LOVABLE_CRON_SECRET`, `LOVABLE_CRON_SECRET_PREVIOUS` — Scheduled job authentication

### Playground Voice & LLM Providers (Optional per provider)
- `OPENAI_API_KEY`, `GROQ_API_KEY`, `DEEPGRAM_API_KEY`, `ELEVENLABS_API_KEY`, `SARVAM_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`

### Messaging & Telephony Channels
- `WHATSAPP_API_KEY` — WhatsApp webhook verification and messaging connector
- `BOLNA_API_TOKEN` — Shared bearer token for Bolna custom LLM and caller lookup routes
- `TWILIO_API_KEY` — Owner-only Twilio phone number configuration

### Publishing & Utility Scripts
- `LOVABLE_WORKSPACE_API_KEY`, `LOVABLE_PROJECT_ID` — Used by `scripts/publish-lovable.mjs` (keep local, never commit)
- `GOOGLE_PLACES_API_KEY`, `CLINIC_OWNER_USER_ID` — Used by `scripts/discover-clinics.ts`

---

## Environments, Staging Sync & Publishing

This repository (`conversational-ai-studio-staging`) is the active staging workspace:

1. **Staging Sync**: Pushing to `main` here triggers [`.github/workflows/sync-to-production-staging.yml`](.github/workflows/sync-to-production-staging.yml), which mirrors source changes to the `staging` branch of `jayaraju-gorle/conversational-ai-studio` (`staging.conversationalaistudio.online`) while preserving production `.env` and secret files. Requires the `SYNC_PAT` repository Actions secret.
2. **Production Promotion**: Promote reviewed changes from `staging` to `main` on `jayaraju-gorle/conversational-ai-studio` only when ready for production. Lovable stays synced to production `main`.
3. **Publishing to Production**: Pushing to the Lovable-synced branch updates the Lovable project without changing the live custom domain. To publish:
   - Create a workspace API key with `projects:write` at [lovable.dev/settings/api-keys](https://lovable.dev/settings/api-keys) (Business plan or higher).
   - Set `LOVABLE_WORKSPACE_API_KEY` (and `LOVABLE_PROJECT_ID` if your workspace has multiple projects).
   - Run `node scripts/publish-lovable.mjs`.

---

## Notes

- Playground costs are estimates based on public list prices and displayed in the user's selected currency.
- Use headphones in voice mode so the microphone doesn't pick up agent playback.
- Avoid rewriting pushed git history (force-pushing, rebasing, or amending) on branches synced with Lovable.

Inspired by [conversational-ai-playground](https://github.com/jayaraju-gorle/conversational-ai-playground).
