# 90-day visitor-growth and acquisition plan

Audit: 26 December 2026. Proposed execution: 28 December–27 March 2027. Research only; no app edits, publication, connections, campaign changes or spending. Execution requires separate approval.

## 1. Strategy

The developer/engineering/product audience requested is not the live homepage's clinic-booking audience. Propose a dedicated indexable developer page, e.g. `/voice-ai-playground`, prominently linked; distribute there. Preserve existing clinic traffic. Keep Conversational Flows Studio branding; distinguish Mirai's clinic service. Wholesale homepage change needs a separate decision.

Prioritize destination/proof → activation/speed → tutorials/comparisons → distribution/repeat usage → paid tests. Assume 8–12 founder hours/week, English/global developers with an Indic-speech niche; capacity/geography/monetization need confirmation.

## 2. Verified live audit

- Homepage title/H1/navigation and primary CTAs sell clinic booking, not developer experimentation. Studio is near the bottom.
- `/demo` returns 200; signed-out `/playground` leads to `/auth?next=%2Fplayground`. Guest replies/audio/metrics are illustrative, with no real microphone/provider use. Its “Turn on the mic” wording conflicts with that disclaimer. Retain sign-in for real AI usage; never advertise samples as measured benchmarks.
- `/privacy` and `/terms` return 200, November 2026 dates, clinic-focused. Expand to verified studio audio/accounts/providers/keys/charges/deletion.
- `/about`, `/contact`, `/security`, `/docs`, `/changelog` return genuine 404s. Contact already exists at `/#contact-us`; prioritize About, Docs and factual Security. No invented certifications/testimonials. Changelog needs actual dated changes.
- robots/sitemap return 200; 42 same-domain URLs; unknown URL returns 404. Twenty pages sampled; substantial homepage text without JavaScript and canonical/OG/Twitter/schema present. No universal crawl/rendering/canonical blocker found; not all pages' indexing verified.
- `/llms.txt` and shared social-image wording are clinic-oriented. Add developer public pages/sharing images after approval; not private sessions. Homepage examples are illustrative, not customer proof.

## 3. Baselines and speed

Analytics, **28 Nov–25 Dec**: 857 visits, 1,135 pageviews, 1.32 pages/visit. Channels: ads 411, direct 320, social 77, search 46, AI 1, referral 2. Visits are sessions, not people; Direct is unattributed. Search includes 15 `accounts.google.com` referrals, not pure organic discovery.

Top pages: ROI calculator 457 visits, home 219, web assistant 62, integrations 55. Of ads visits, 401 visited clinic ROI. Page counts overlap; not funnels. These totals cannot identify owners/customers/qualified developers.

Search Console, **25 Nov–22 Dec**: 15 clicks/108 impressions, 13.9% CTR; nine clicks to Hanvi's profile, six to home. Home is submitted/indexed, crawled 22 Dec, apex HTTPS canonical. Google AI Overviews/AI Mode: two clicks/21 impressions, included in totals—not ChatGPT/Claude/Gemini-app citations. Previous period: 0 clicks/12 impressions; too small for causality.

Real-visitor p75, **28 Nov–26 Dec**, reading counts in brackets:

| Page | LCP | FCP | INP | CLS |
|---|---|---|---|---|
| Home | 3.99 s [144] | 4.32 s [170] | 216 ms [74] | 0.0017 [155] |
| ROI | 3.24 s [303] | 3.34 s [330] | 304 ms [60] | 0 [448] |
| Good target | ≤2.5 s | ≤1.8 s | ≤200 ms | ≤0.1 |

Loading misses good thresholds; stability is good. Samples differ: p75s are not one additive timeline. Home TTFB 2.54 s [199]: investigate delivery/server response, then fonts/scripts/main-thread work. Source shows external fonts/analytics/global assistant—candidates, not causes. No justification to assume Cloud resizing fixes it. Voice latency is separate; demo/playground samples insufficient; no lab score obtained.

## 4. Conversion and measurement

Promise: **“Compare voice-AI stacks before you build.”** Show real-use recording, supported modes/providers, quality/latency/cost, access/key/credit requirements and limitations. Actions: Explore sample; Run real comparison.

North star: weekly accounts completing real two-stack comparisons, excluding samples/staff. Activation: two configurations each complete three successful real turns. Track landing → sample → sign-up → real session → comparison → seven-day return, plus permissions/provider errors. No secrets/audio/transcript contents in marketing events.

GA4/Meta clinic helpers exist, delivery unverified. Lovable custom events were empty in 19–26 Dec and 28 Nov–5 Dec—not proof GA4 is absent. Activation/retention/revenue unknown; establish weeks 1–2. Visit data cannot join people across sessions.

## 5. Content and search intent

Semrush monthly estimates: US “voice ai platform” 1,300, “text to speech comparison” 20, “speech to text benchmark” 10, “voice agent latency” 10; India platform 590, TTS comparison 10. Other exact terms lack data: unknown, not zero. Not global demand; exact-term SERP tools had no data. Web research found Pipecat, Artificial Analysis and LatencyGrid addressing the category.

Publish 6–8 substantive pieces:
1. Voice AI playground/compare stacks — product evaluation and honest access.
2. Measuring voice-agent latency — engineering: end-of-speech to audible response, stages, p50/p95/errors.
3. STT–LLM–TTS vs speech-to-speech — architecture: interruptions/tools/cost.
4. Deepgram vs Whisper — selection: streaming/finalization vs batch, supported endpoints.
5. TTS comparison — selection: same script, first audio, quality rubric/cost.
6. Hindi/Telugu code-switching — niche: Sarvam vs supported alternatives, names/numbers.
7. Voice-agent cost/minute worksheet — budgeting: audio/tokens/silence/retries/currency, not clinic ROI.
8. Browser voice tutorial/debugging — permissions/cancellation/streaming/settings.

Include author/date, models/versions/region/sample size, definitions, price sources/date, failures and non-private results. Label 20–30 repeated turns preliminary, not definitive rankings. Never present summed illustrative stages as measured end-to-end latency. References checked: [Pipecat methodology](https://github.com/pipecat-ai/stt-benchmark/), [LatencyGrid](https://latencygrid.dev/); neither proves this product's performance.

## 6. Week-by-week roadmap

| Week | Output |
|---|---|
| 1 | Offer/access/model inventory, event baseline/specification, five target testers |
| 2 | Proposed developer landing/demo clarity; speed diagnosis; Docs/methodology/About; five observed sessions |
| 3 | Latency tutorial, 90-second demo, first activation cohort |
| 4 | Architecture article + YouTube; internal links/index inspection; largest onboarding fix |
| 5 | STT comparison/video; five engineer invitations; review 30 qualified visits |
| 6 | TTS comparison; Security/studio legal facts; directory submission |
| 7 | Indic experiment/clips; five educator/provider pitches |
| 8 | Cost worksheet/video; guided benchmark; rerun invitations |
| 9 | Debugging tutorial; improve best two pieces; changelog |
| 10 | Consolidated report; partner demo/newsletter/repository contribution; conditional Show HN |
| 11 | Source-cohort activation/error review; repeat winner; conditional paid proposal |
| 12 | Refresh models/prices; partner follow-up; permissioned case study; seven-day returns |
| 13 | Days 85–90: review KPIs/costs/search, retire weak tactics, choose next quarter |

From week 3: two LinkedIn posts, five helpful community contributions and five targeted invitations/week. Each article becomes a video/clip and two posts. Reduce scope before quality.

## 7. Distribution and AI discovery

YouTube: four walkthroughs/six clips, real audio/settings/caveats, result early, chapters and tracked links; judge qualified starts. LinkedIn: trade-off charts, debugging and PM checklists; current reach unverified.

Checked destinations: [DEV conduct](https://dev.to/code-of-conduct) requires sources/AI disclosure; promotion eligibility/activity unverified. [Show HN](https://news.ycombinator.com/showhn.html) needs usable work, low barriers, not landing pages/no solicited upvotes; preserve paid-use sign-in. [Voice Agent Index](https://voiceagentindex.com/submit/) accepts evidence-led email submissions; manual review, fee/inclusion unverified. [LiveKit docs](https://docs.livekit.io/) confirm technical fit, not community permission. Pitch five educators/providers on reproduction/tutorials; seek one collaboration. Reddit rules unavailable: ask moderators before promotion.

AI discovery: crawlable direct answers, headings/tables/authors/dates/limitations/sources; landing → docs → comparisons → demo. Maintain public sitemap/llms; manually log citations from ten fixed prompts weekly across ChatGPT/Claude/Gemini, date/search mode included. Not guaranteed rankings.

Official references: [Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI](https://developers.openai.com/api/docs/bots), [Claude](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). Search access differs from training. Robots permits access; firewall unverified. llms.txt alone guarantees nothing; MCP integrations are separate.

## 8. KPIs, experiments and dependencies

Establish developer-qualified baseline in weeks 1–2, not from 857 mixed visits. Provisional day-90 targets—not forecasts—final-28-day qualified visits 100–250, sign-ups 10–25, activated accounts 5–15, seven-day repeat accounts 2–5; 6–8 pieces, four videos, 3–5 earned mentions/links. Separate accounts/sessions. GSC target 30–60 total clicks/final 28 days versus 15; report developer clicks separately. Indexing/citations not promised.

Low-cost tests: five usability sessions; sequential two-promise landing test; tutorial/video topic test; guided benchmark session; five partner pitches. Low volume calls for interviews/directional changes, not false A/B significance. Review source/content weekly, counts before rates; use UTMs.

Paid waits for demonstrated comparison completion/return behavior, known costs/pricing and acceptable loss. Then propose narrow high-intent search over broad clinic-oriented Meta traffic. Define approved total loss cap, geography/exclusions, cost/activated account and pause criteria first. No justified CAC/budget forecast without contribution/conversion data. Existing ads not changed or profitability-reviewed.

Dependencies: founder time, engineering approval, accurate catalog/prices, legal facts, permissioned recordings/quotes, measurement/community rules. If engineering is delayed, distribute truthful tutorials/recordings with existing sample.

## 9. Verification limits

Verified live text/statuses, desktop screenshot, 20/42 sitemap pages, robots/llms, stored homepage indexing, available search/visit/vitals data, selected code/external sources. Not verified: all-page indexing, mobile interaction journey, fresh Google OAuth/paid calls, complete funnel/retention, GA4 delivery, sales/margins/ad economics, backlinks/current social reach, firewall logs, compliance/certifications. Search snippets showed stale homepage copy; fresh live fetch determined the audit. No execution occurred.
