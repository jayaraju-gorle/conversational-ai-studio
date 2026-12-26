# 90-day visitor-growth and acquisition plan

Research date: 26 December 2026. Proposed execution: 28 December 2026–27 March 2027. This is research only: no app changes, publication, account connections, campaign changes or spending were performed. All future execution requires separate approval.

## 1. Decision and priorities

Grow the **voice-AI experimentation studio for developers, voice engineers and product teams**, not clinic appointment enquiries. The biggest obstacle is audience mismatch: the live homepage sells clinic booking, while the studio appears near the bottom under “For technical teams.” Its main buttons lead to clinic pilot onboarding and the clinic website demo.

Do not abruptly replace the clinic homepage or discard existing clinic search traffic. First propose a dedicated, indexable developer landing page (for example `/voice-ai-playground`), link it prominently, and direct developer distribution there. Keep the existing brand, Conversational Flows Studio; distinguish the studio from the Mirai clinic service. A later homepage reorganization is a separate business decision.

Priority order:
1. Establish a credible developer destination and measurable activation journey.
2. Address measured page-loading problems and document product limitations.
3. Publish reproducible tutorials/comparisons and distribute each one.
4. Earn developer feedback, citations, links and repeat usage.
5. Consider small paid tests only after activation and economics are understood.

Working assumption: founder-led, 8–12 hours weekly, English content, global technical audience with an India/Indic-speech niche. This is a planning assumption, not verified available capacity.

## 2. Verified live-site audit

| Area | Evidence checked this turn | Implication |
|---|---|---|
| Positioning | Homepage title: “Conversational Doctor Appointment Booking for Clinics \| Mirai”; clinic-focused H1, navigation and main CTAs | Developer campaigns currently arrive at the wrong offer |
| Conversion journey | `/demo` is public, HTTP 200; `/playground` redirects signed-out visitors to `/auth?next=%2Fplayground` | Use developer landing → sample → sign-in → real comparison; preserve destination after sign-in |
| Demo credibility | Banner states samples, replies, audio activity and metrics are illustrative; source confirms no real microphone/provider use in guest mode | Never advertise this as a free live provider benchmark; retain sign-in for real AI usage |
| Demo clarity | Published sample also says “Turn on the mic below and say hello,” despite its no-recording disclaimer | Plan clearer sample-control wording and a short real-use recording |
| Trust pages | `/privacy` and `/terms` return 200, November 2026 dates, clinic-focused text | Expand coverage to studio accounts, recordings/transcripts, provider processing, keys, billing and deletion after verifying actual practices |
| Other trust pages | `/about`, `/contact`, `/security`, `/docs`, `/changelog` return genuine 404s | Propose About, Docs and factual Security first; Contact already exists at `/#contact-us`, so a new Contact page is not the first blocker |
| Proof | Homepage examples are labeled illustrative; clinic directory pages exist | These are not verified developer testimonials, paid customers or benchmark results |
| Technical SEO | robots and sitemap return 200; sitemap lists 42 same-domain URLs, no lastmod values; no whole-site crawler block; unknown path returns 404 | Basics exist. Missing lastmod is not itself a problem; inspect priority-page coverage rather than indexing every URL |
| Crawlable content | 20 sitemap pages checked; homepage serves substantial text without JavaScript, canonical/OG/Twitter tags and structured data | No evidence of a universal rendering/canonical blocker in the sampled pages |
| AI discovery | `/llms.txt` returns 200 but focuses on clinic booking, directories and integrations | Add developer public pages when approved; do not expose private sessions or credentials |

The shared social image/description is clinic-oriented even on the studio demo. Propose studio-specific sharing metadata and screenshots. Use truthful Organization/SoftwareApplication metadata where appropriate; extra schema or FAQ markup is not a substitute for useful content.

## 3. Baseline: traffic, search and speed

**Published analytics, 28 November–25 December 2026:** 857 visits, 1,135 pageviews, 1.32 pages/visit. These are sessions, not unique people. Attribution: 411 ads, 320 direct, 77 social, 46 search, 1 AI, 2 referral. Direct is unattributed, not proof of loyal users. Search includes 15 `accounts.google.com` referrals, so do not treat all 46 as organic search acquisition.

Top visited pages: ROI calculator 457 visits, homepage 219, website assistant 62, integrations 55. Of ads-attributed visits, 401 visited the clinic ROI calculator. Page counts overlap across visits and are not landing-page funnels. The data cannot identify owners, customers or developer-qualified visitors. Existing paid traffic is not evidence of studio demand.

**Search Console, 25 November–22 December:** 15 clicks, 108 impressions, 13.9% CTR. Nine clicks went to the Hanvi clinic profile and six to the homepage. Google reports the homepage “Submitted and indexed,” last crawled 22 December, apex HTTPS canonical. Two clicks/21 impressions were reported for Google's AI Overviews/AI Mode combined, already included in totals. This does not measure ChatGPT, Claude or Gemini-app citations. Earlier period: 0 clicks/12 impressions; low counts cannot establish cause or broad ranking strength.

**Real-visitor speed, 28 November–26 December, p75:**

| Page | LCP; readings | FCP; readings | INP; readings | CLS; readings |
|---|---|---|---|---|
| Homepage | 3.99 s; 144 | 4.32 s; 170 | 216 ms; 74 | 0.0017; 155 |
| ROI calculator | 3.24 s; 303 | 3.34 s; 330 | 304 ms; 60 | 0; 448 |
| Good target | ≤2.5 s | ≤1.8 s | ≤200 ms | ≤0.1 |

Loading misses good thresholds; layout stability is good. Metrics have different sample populations, so their p75s are not one additive timeline. Homepage TTFB p75 is 2.54 s (199 readings). Investigate delivery/server response, then fonts, scripts and main-thread work—not just images. Source shows external font CSS, analytics scripts and a globally mounted assistant; these are investigation candidates, not confirmed causes. Do not assume resizing Cloud will fix this. Voice-response latency is a separate product metric.

Recent page-level data does not support rating `/demo` or `/playground` speed. No new Lighthouse/PageSpeed lab score was obtained.

## 4. Acquisition journey and measurement

Proposed landing promise: **“Compare voice-AI stacks before you build.”** Explain speaking to real agents after sign-in, changing STT/model/TTS choices, comparing response quality, latency and estimated cost, and current access/key/credit requirements. Primary action: “Explore sample comparison”; secondary: “Run a real comparison.” Include a 60–90-second recording, supported-provider list, limitations and methodology links.

North star: **weekly distinct accounts completing a real two-stack comparison**, excluding samples and staff tests. Activation: two configurations each complete at least three successful real turns in the same comparison session. Track completion even if one provider fails, but do not count it as activation.

Proposed events: developer landing viewed → sample started → sign-up completed → real session started → comparison completed → result revisited/shared → return within seven days. Measure microphone denials, provider errors and time to first successful turn. Avoid recording secrets, raw audio or transcript contents in marketing events.

GA4/Meta and clinic conversion helpers exist in source, but delivery/report accuracy was not verified. Lovable custom-event discovery returned no events in 19–26 December or 28 November–5 December; this does not prove GA4 events are absent. Developer activation, retention, paid customers and revenue remain unknown. Establish these in weeks 1–2 before promising conversion rates. Use account-based retention only with appropriate consent; current visit tables cannot join people across sessions.

## 5. Content and target intent

Semrush US estimates: “voice ai platform” 1,300 monthly searches; “text to speech comparison” 20; “speech to text benchmark” 10; “voice agent latency” 10. India: platform 590, TTS comparison 10. Other exact terms lack data; missing means unknown, not zero. US/India estimates are not global demand. Exact-term SERP tools returned no data; web research instead found Pipecat, Artificial Analysis and LatencyGrid addressing these problems.

| Priority topic | Intent and deliverable |
|---|---|
| Voice AI playground / compare voice AI stacks | Product evaluation: dedicated landing, honest access explanation |
| How to measure voice-agent latency | Implementation: end-of-speech → first audible response, stage timing, p50/p95, errors |
| STT → LLM → TTS vs speech-to-speech | Architecture choice: controlled comparison, interruptions, tools, cost and constraints |
| Deepgram vs Whisper for real-time agents | Vendor selection: separate streaming/finalization from batch; current supported endpoints only |
| Text-to-speech comparison for voice agents | Vendor selection: same script, first audio, quality rubric and cost; name only supported models |
| Hindi/Telugu code-switching: Sarvam vs alternatives | Narrow engineering need: consented/public test audio, names/numbers, latency and accuracy |
| Voice-agent cost per minute: calculation worksheet | Budgeting: audio, tokens, silence, retries and currency; not the existing clinic ROI calculator |
| Browser voice-agent tutorial and debugging guide | Implementation: microphone permissions, cancellation, streaming and reproducible configuration |

Publish 6–8 substantive pieces, not dozens of thin vendor pages. Each needs author, date, tested versions, region, sample size, exact timing definitions, pricing source/date, failure cases and raw non-private results. Start with small exploratory tests; label 20–30 repeated turns as preliminary, not definitive rankings. Never derive measured end-to-end latency by summing illustrative component estimates. Pipecat's detailed benchmark is a methodology reference, not proof of this product's performance: https://github.com/pipecat-ai/stt-benchmark/.

## 6. Week-by-week roadmap

| Week | Work and measurable output |
|---|---|
| 1 | Approve developer destination/offer; inventory real access, credits and supported models; recruit 5 target testers; define baseline and event specification |
| 2 | Proposed landing/demo wording and attribution fixes; diagnose speed; publish truthful Docs quickstart, methodology and About content after separate approval; observe 5 end-to-end sessions |
| 3 | Latency tutorial + 90-second demo + 2 founder LinkedIn posts; 5 helpful community replies; record first instrumented activation cohort |
| 4 | Architecture comparison + first 6–10-minute YouTube walkthrough; link relevant pages; inspect priority URLs in Search Console; fix largest observed onboarding obstacle |
| 5 | STT comparison with reproducible configurations; companion video; 5 personalized engineer feedback invitations; review first 30 qualified landing visits |
| 6 | TTS comparison; update Docs/Security/Privacy/Terms with verified studio practices; submit one evidence-led developer directory listing |
| 7 | Indic-speech experiment + demo clips; contact 5 relevant provider/framework educators with the methodology and a specific collaboration proposal |
| 8 | Cost worksheet + tutorial/video; run one small guided benchmarking session; invite first users to rerun a changed stack |
| 9 | Publish a debugging tutorial from actual tester questions; improve the two pieces generating qualified visits; add changelog with real dated changes |
| 10 | Consolidated benchmark report; seek one partner newsletter/demo or repository contribution; consider Show HN only if the product is genuinely easy to try |
| 11 | Compare source cohorts by activation and errors; repeat the best organic format; optional paid-test proposal only if prerequisites below pass |
| 12 | Refresh model/pricing results; second partner attempt; publish permissioned user case study if evidence exists; assess seven-day return behavior |
| 13 | Days 85–90: review acquisition, activation, retention, costs and search; retire weak tactics; choose next-quarter audience/channel from evidence |

Maintain 2 LinkedIn posts/week, 5 substantive community contributions/week, and 5 targeted feedback invitations/week from week 3. Repurpose every major article into one screen-recorded video or clip and two posts. Reduce scope before reducing research quality.
