# 90-day visitor-growth and acquisition plan

Research: 26 December 2026. Proposed execution: 28 December–27 March 2027. Research only: no app changes, publication, connections, campaign changes or spending. Future execution needs separate approval.

## 1. Strategy: resolve the audience mismatch first

The requested audience is developers, voice engineers, product managers and voice-application teams. The **live homepage instead sells clinic appointment booking**. Its primary buttons lead to clinic pilot onboarding and the clinic website demo; the studio appears near the bottom under “For technical teams.”

Create a dedicated, indexable developer destination, provisionally `/voice-ai-playground`, prominently linked from the homepage. Direct developer content and campaigns there. Preserve clinic pages and their existing search traffic; do not abruptly replace the homepage. Use the existing brand, Conversational Flows Studio, and distinguish the studio from the Mirai clinic service. A homepage reorganization is a separate business decision.

Priority order: credible developer destination → measurable activation and loading fixes → reproducible tutorials/comparisons → distribution and repeat usage → carefully gated paid tests.

Assumptions: founder-led, 8–12 hours/week; English/global technical audience, with India/Indic-speech expertise as a niche. Capacity, studio monetization and target geography are not verified.

## 2. Verified audit

| Area | Evidence checked this turn | Recommended action |
|---|---|---|
| Positioning | Homepage title is “Conversational Doctor Appointment Booking for Clinics \| Mirai”; clinic-focused H1/navigation | Separate developer acquisition journey |
| Demo/journey | `/demo` returns 200; `/playground` sends signed-out visitors to `/auth?next=%2Fplayground` | Landing → sample → sign-in → real comparison; test return destination |
| Demo honesty | Banner and source explicitly say replies, audio activity and metrics are illustrative; guest mode has no real microphone/provider use | Never advertise a free live provider benchmark; retain sign-in for paid AI usage |
| Demo friction | Sample also says “Turn on the mic below and say hello” despite its disclaimer | Clarify sample controls and show a short recording of real use |
| Privacy/Terms | Both return 200, dated November 2026, with clinic-focused text | Expand to studio accounts, audio/transcripts, provider processing, keys, charges and deletion after verifying practices |
| Other trust pages | `/about`, `/contact`, `/security`, `/docs`, `/changelog` return genuine 404s | Prioritize About, Docs and factual Security; Contact already exists at `/#contact-us` |
| Credibility | Homepage examples are labeled illustrative; clinic directory exists | Neither establishes developer testimonials, paid customers or benchmark results |
| Indexability | robots/sitemap return 200; 42 same-domain sitemap URLs; no whole-site crawler block; unknown path returns 404 | Inspect priority URLs, not “index everything”; absent lastmod is not inherently a defect |
| Rendering/metadata | 20 sitemap pages sampled; substantial homepage text without JavaScript; canonical/OG/Twitter/schema present | No universal rendering/canonical blocker found in sampled pages |
| AI discovery | `/llms.txt` returns 200 but focuses on clinic booking and directories | Add approved public developer pages; exclude private sessions and credentials |

Shared social-image wording is clinic-oriented even on the studio demo. Propose studio-specific sharing metadata and screenshots. About should state verified ownership, purpose and support details; Docs should cover access, supported modes, keys/credits, metrics and errors. Security should state actual practices and limitations—not invented certifications. Changelog should contain real dated changes. These pages support evaluation, not guaranteed rankings.

## 3. Baselines and performance

**Published analytics, 28 Nov–25 Dec:** 857 visits, 1,135 pageviews, 1.32 pages/visit. These are sessions, not unique people. Channels: 411 ads, 320 direct, 77 social, 46 search, 1 AI, 2 referral. Direct means unattributed. Search includes 15 `accounts.google.com` referrals; do not call all 46 organic acquisition.

Top pages by visits: ROI calculator 457, homepage 219, website assistant 62, integrations 55. Of ads-attributed visits, 401 visited the clinic ROI calculator. Counts overlap across pages and are not funnels. Owners/customers/qualified developers cannot be identified from these totals. Existing ads do not validate studio demand.

**Search Console, 25 Nov–22 Dec:** 15 clicks, 108 impressions, 13.9% CTR; nine clicks to Hanvi's clinic profile and six to the homepage. Homepage is “Submitted and indexed,” last crawled 22 Dec, with apex HTTPS canonical. Google AI Overviews/AI Mode combined: two clicks/21 impressions, already included in totals. This is not ChatGPT/Claude/Gemini-app citation data. Previous 28 days: 0 clicks/12 impressions; low counts cannot establish causes or broad ranking strength.

**Real-visitor p75, 28 Nov–26 Dec; each value includes its reading count:**

| Page | LCP | FCP | INP | CLS |
|---|---|---|---|---|
| Home | 3.99 s (144) | 4.32 s (170) | 216 ms (74) | 0.0017 (155) |
| ROI calculator | 3.24 s (303) | 3.34 s (330) | 304 ms (60) | 0 (448) |
| Good threshold | ≤2.5 s | ≤1.8 s | ≤200 ms | ≤0.1 |

Loading misses good thresholds; stability is good. Different samples mean these p75s are not one additive timeline. Home TTFB p75: 2.54 s (199). Investigate delivery/server response, then fonts, scripts and main-thread work. Source shows external font CSS, analytics scripts and a globally mounted assistant: candidates, not confirmed causes. Do not assume resizing Cloud fixes speed. Voice response latency is a separate metric. `/demo` and `/playground` lack enough recent samples to rate; no lab PageSpeed score was obtained.

## 4. Conversion and measurement

Landing promise: **“Compare voice-AI stacks before you build.”** Explain real agents after sign-in, STT/model/TTS changes, response quality, latency and estimated cost, with current key/credit/access requirements. Primary action: “Explore sample comparison”; secondary: “Run a real comparison.” Include a 60–90-second real-use recording, supported-provider list, limitations and methodology.

North star: weekly distinct accounts completing a real two-stack comparison, excluding staff and samples. Activation: two configurations each complete at least three successful real turns in one comparison session. Track failures separately; failed comparisons are not activations.

Proposed funnel: developer landing → sample start → sign-up → real session → completed comparison → seven-day return. Record microphone denial, provider errors and time to first successful turn. Never send secrets, raw audio or transcript contents to marketing analytics.

GA4/Meta and clinic event helpers exist in source, but reporting/delivery was not verified. Lovable custom-event discovery returned no events for 19–26 Dec or 28 Nov–5 Dec; this does not prove GA4 events are absent. Developer activation, retention, customers and revenue remain unknown. Establish these in weeks 1–2. Current visit tables cannot join people across sessions; account-based retention needs separate, appropriate measurement.

## 5. SEO/content roadmap

Semrush estimates: US “voice ai platform” 1,300 searches/month; “text to speech comparison” 20; “speech to text benchmark” 10; “voice agent latency” 10. India: platform 590, TTS comparison 10. Other exact terms lack data: unknown, not zero. US/India are not global demand. Exact-term SERP tools returned no data; web research found Pipecat, Artificial Analysis and LatencyGrid addressing the category.

| Topic | Search intent and original contribution |
|---|---|
| Voice AI playground / compare voice AI stacks | Product evaluation: dedicated landing, honest access explanation |
| How to measure voice-agent latency | Implementation: end-of-speech → first audible response, stages, p50/p95 and errors |
| STT → LLM → TTS vs speech-to-speech | Architecture: controlled comparison of interruptions, tools, cost and constraints |
| Deepgram vs Whisper for real-time agents | Selection: separate streaming/finalization from batch; supported endpoints only |
| TTS comparison for voice agents | Selection: same script, first audio, quality rubric, current supported models |
| Hindi/Telugu code-switching: Sarvam vs alternatives | Niche engineering: public/consented audio, names/numbers, latency and accuracy |
| Voice-agent cost per minute worksheet | Budgeting: audio, tokens, silence, retries and currency—not clinic ROI |
| Browser voice-agent tutorial/debugging | Implementation: permissions, cancellation, streaming and reproducible settings |

Publish 6–8 substantive pieces, not thin vendor-page volume. Every benchmark needs author/date, tested versions, region, sample size, definitions, price sources/date, failures and non-private results. Label 20–30 repeated turns preliminary; never rank vendors definitively from a small run or sum illustrative estimates into “measured” latency. Reference methodology: [Pipecat STT benchmark](https://github.com/pipecat-ai/stt-benchmark/). Category example: [LatencyGrid](https://latencygrid.dev/), whose live page showed December results; do not copy its headline numbers as your own evidence.

## 6. Week-by-week delivery

| Week | Priority output |
|---|---|
| 1 | Approve developer offer/destination; inventory access/models; define events/baseline; recruit 5 target testers |
| 2 | Proposed landing/demo clarity and attribution fixes; speed diagnosis; Docs quickstart/methodology/About; observe 5 end-to-end sessions |
| 3 | Latency tutorial, 90-second demo, 2 LinkedIn posts, 5 helpful community replies; first activation cohort |
| 4 | Architecture comparison and 6–10-minute YouTube walkthrough; internal links; priority URL inspection; largest onboarding fix |
| 5 | STT comparison/video; 5 personalized engineer invitations; review first 30 qualified landing visits |
| 6 | TTS comparison; factual Security and studio legal coverage; one evidence-led directory submission |
| 7 | Indic-speech experiment/clips; 5 provider/framework educator collaboration invitations |
| 8 | Cost worksheet/tutorial/video; one guided benchmarking session; invite users to rerun changed stacks |
| 9 | Debugging tutorial from actual feedback; improve best two pieces; real dated changelog |
| 10 | Consolidated report; seek partner newsletter/demo or repository contribution; Show HN only if genuinely easy to try |
| 11 | Compare source cohorts by activation/errors; repeat winning format; optional paid-test proposal if gates pass |
| 12 | Refresh models/prices; second partner attempt; permissioned case study if evidence exists; review seven-day returns |
| 13 | Days 85–90: review traffic, activation, retention, costs/search; retire weak tactics; choose next-quarter focus |

From week 3: two LinkedIn posts, five substantive community contributions and five targeted feedback invitations weekly. Each article becomes a video/clip plus two posts. Reduce scope before research quality.

## 7. Distribution and AI-search discovery

- **YouTube:** four focused walkthroughs plus six short clips. Show the result early, real screen/audio, settings, caveats, chapters and a pinned tutorial/demo link. Track description links with UTMs; judge qualified starts, not views alone.
- **Founder LinkedIn:** trade-off charts, debugging lessons and PM evaluation checklists; one specific question per post. Current followers/reach are unverified; do not assume the old audience matches developers.
- **DEV:** adapt useful tutorials, canonical-link originals where supported, cite sources/disclose AI assistance. [Code of Conduct](https://dev.to/code-of-conduct) checked; promotional eligibility/activity not established.
- **Hacker News:** [Show HN rules](https://news.ycombinator.com/showhn.html) checked: usable work, preferably without signup barriers; not a landing page, no solicited upvotes. Keep current sample honest; do not bypass paid-use sign-in to qualify.
- **Directory:** [Voice Agent Index submission](https://voiceagentindex.com/submit/) checked: email product/use case/pricing/setup/docs and evidence; manual review, no inclusion guarantee. Current fee not verified.
- **Partnerships:** pitch benchmark reproduction or tutorial collaboration to framework/provider educators, not generic link exchanges. [LiveKit docs](https://docs.livekit.io/) checked for technical fit; community access/rules unverified. Reddit rules could not be fetched: obtain moderator permission before promotion. Contact five relevant prospects, seek one collaboration; these are targets, not existing relationships.
- **AI search:** answer questions directly in crawlable text, use stable headings, tables, dates, authors, limitations and source links. Link landing → docs → comparisons → demos. Maintain public sitemap/llms guidance; do not mass-index private/legal pages. Weekly manual checks of a fixed 10-prompt set across ChatGPT, Claude and Gemini, logging citations, date and search mode; variability makes this directional, not a ranking KPI.

Official references checked: [Google AI guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI search crawler](https://developers.openai.com/api/docs/bots), [Claude crawlers](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). Search access differs from training permission. Current wildcard robots allows access; firewall access was not verified. No evidence here makes llms.txt alone a citation guarantee. MCP integration is separate from earning AI-search recommendations.

## 8. Targets, experiments and spending gates

Use weeks 1–2 to establish a **developer-qualified** baseline; do not compare it directly with 857 mixed visits. Provisional day-90 targets, not forecasts: final-28-day developer-qualified visits 100–250; sign-ups 10–25; activated accounts 5–15; seven-day repeat accounts 2–5; 6–8 useful pieces, 4 videos, 3–5 earned relevant mentions/links. Separate users from sessions. Target total GSC clicks 30–60/final 28 days versus 15 now, reporting developer-content clicks separately; indexing/citations are not promised.

Experiments: five usability sessions; sequential comparison of two landing promises; one tutorial/video topic test; one benchmarking clinic for engineers; five partner pitches. At low traffic use interviews and directional changes, not spurious A/B significance. Review weekly by source and content; report counts before rates.

Paid acquisition waits until real comparison completion, return behavior, access costs, pricing and acceptable loss are known. Favor a narrow high-intent search-test proposal over broad clinic-oriented Meta traffic for this audience. Never reuse clinic enquiry events as developer activation. Define total approved loss cap, geography, exclusions, cost per activated account and pause criteria before launch. No budget/CAC forecast is justified without customer contribution and conversion data. Existing ads were not changed or reviewed for profitability.

Dependencies: founder time, engineering approval, accurate provider catalog/prices, legal/security facts, permissioned recordings and user quotes, measurement and community rules. If engineering is delayed, distribute clearly labeled recordings/tutorials to the current demo rather than pretend it is live.

## 9. Verification limits

Verified live content/statuses, desktop screenshot, 20/42 sitemap pages, robots/llms, stored homepage indexing, available Search Console/visit data, real-visitor vitals and selected source code/external references. Not verified: index status of all pages, mobile interaction journey, fresh Google OAuth or paid provider calls, full funnel/retention, GA4 delivery, sales/margins, ad-account economics, backlink profile, current social reach, firewall crawler logs, legal compliance or third-party certifications. Search snippets included stale old homepage copy; the fresh live fetch—not the snippet—determined this audit. No implementation, publication, connections or spending occurred.
