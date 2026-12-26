# 90-day visitor-growth and acquisition plan

Audit: 26 December 2026. Proposed execution: 28 December–27 March 2027. Research only; no app edits, publication, connections, campaign changes or spending. Execution requires separate approval.

## 1. Strategic recommendation

**Resolve the audience mismatch before acquiring more traffic.** The requested audience is developers, voice engineers, product managers and voice-application teams. The live homepage instead sells clinic appointment booking; its primary actions lead to clinic onboarding and the clinic website demo. The studio appears near the bottom.

Propose a dedicated, indexable developer destination, such as `/voice-ai-playground`, prominently linked from the homepage. Send technical distribution there. Preserve clinic pages and their search traffic; a wholesale homepage change is a separate business decision. Keep the existing brand, Conversational Flows Studio, distinguishing it from the Mirai clinic service.

Priorities: developer destination and credible proof → activation measurement and speed → useful tutorials/comparisons → distribution and repeat usage → gated paid tests.

Assumptions: founder-led, 8–12 hours/week, English/global technical audience with India/Indic-speech expertise. Capacity, geography and studio monetization need confirmation before execution.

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

## 4. Developer conversion journey

Proposed promise: **“Compare voice-AI stacks before you build.”** Explain real agents after sign-in, STT/model/TTS changes, quality/latency/estimated cost, supported providers and current access/key/credit requirements. Primary action: “Explore sample comparison”; secondary: “Run a real comparison.” Add a 60–90-second real-use recording and methodology/limitations.

North star: weekly distinct accounts completing a real two-stack comparison, excluding staff and samples. Activation: two configurations each complete three successful real turns in one comparison session. Failed comparisons count as errors, not activation.

Measure landing → sample → sign-up → real session → completed comparison → seven-day return, plus microphone denial/provider errors/time to first successful turn. Never send secrets/audio/transcript content to marketing analytics.

GA4/Meta and clinic event helpers exist in source; delivery was not verified. Lovable custom-event discovery returned no events for 19–26 Dec or 28 Nov–5 Dec, which does not prove GA4 events are absent. Developer activation/retention/revenue remain unknown. Current visit tables cannot join people across visits; account-based retention needs appropriate separate measurement.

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

| Week | Priority output |
|---|---|
| 1 | Confirm developer offer/access/models; event specification/baseline; recruit five target testers |
| 2 | Proposed landing/demo clarity, speed diagnosis, Docs/methodology/About; observe five end-to-end sessions |
| 3 | Latency tutorial, 90-second demo, two LinkedIn posts, five helpful community replies; first activation cohort |
| 4 | Architecture comparison and 6–10-minute YouTube walkthrough; internal links/priority indexing inspection; largest onboarding fix |
| 5 | STT comparison/video; five engineer feedback invitations; review first 30 qualified landing visits |
| 6 | TTS comparison; factual Security/studio legal coverage; one directory submission |
| 7 | Indic-speech experiment/clips; five provider/framework educator collaboration pitches |
| 8 | Cost worksheet/tutorial/video; one guided engineering benchmark session; rerun invitations |
| 9 | Debugging tutorial from feedback; improve best two pieces; real dated changelog |
| 10 | Consolidated report; seek partner newsletter/demo or repository contribution; conditional Show HN |
| 11 | Compare source cohorts by activation/errors; repeat winner; optional paid-test proposal if gates pass |
| 12 | Refresh models/prices; second partner attempt; permissioned case study if evidence exists; seven-day return review |
| 13 | Days 85–90: review traffic/activation/retention/costs/search; retire weak tactics; choose next-quarter focus |

From week 3: two LinkedIn posts, five substantive community contributions and five targeted invitations/week. Each article becomes a video/clip plus two posts. Reduce scope before reducing research quality.

## 7. Distribution and AI-search discovery

- YouTube: four 6–10-minute walkthroughs plus six clips. Show result early, real screen/audio/settings/caveats, chapters and tracked tutorial/demo links. Judge qualified starts, not views alone.
- LinkedIn: two founder posts/week—trade-off charts, debugging lessons, PM checklists. Current reach/followers unverified.
- [DEV rules](https://dev.to/code-of-conduct) checked: cite sources/disclose AI assistance; promotion eligibility/activity not established.
- [Show HN rules](https://news.ycombinator.com/showhn.html) checked: usable work, preferably low signup barriers, not landing pages; no solicited upvotes. Keep paid-use sign-in and sample honesty.
- [Voice Agent Index](https://voiceagentindex.com/submit/) checked: email category/pricing/setup/docs/evidence; manual review, no guaranteed inclusion; fee unverified.
- Partners: five personalized reproduction/tutorial pitches to framework/provider educators; target one collaboration. [LiveKit docs](https://docs.livekit.io/) checked for technical fit; community access/rules unverified. Reddit rules could not be fetched: obtain moderator permission before promotion.
- AI discovery: crawlable direct answers, headings/tables/dates/authors/limitations/source links; landing → docs → comparisons → demos. Maintain public sitemap/llms guidance. Weekly manual fixed 10-prompt checks across ChatGPT/Claude/Gemini, logging citations/date/search mode; directional, not guaranteed rankings.

Official references: [Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI](https://developers.openai.com/api/docs/bots), [Claude](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). Search access differs from training permission. Wildcard robots permits access; firewall unverified. llms.txt alone does not guarantee citations; MCP integration is separate from discovery.

## 8. KPIs, experiments and dependencies

Establish developer-qualified baseline in weeks 1–2, not from 857 mixed visits. Provisional day-90 targets—not forecasts—final-28-day qualified visits 100–250, sign-ups 10–25, activated accounts 5–15, seven-day repeat accounts 2–5; 6–8 pieces, four videos, 3–5 earned mentions/links. Separate accounts/sessions. GSC target 30–60 total clicks/final 28 days versus 15; report developer clicks separately. Indexing/citations not promised.

Low-cost tests: five usability sessions; sequential two-promise landing test; tutorial/video topic test; guided benchmark session; five partner pitches. Low volume calls for interviews/directional changes, not false A/B significance. Review source/content weekly, counts before rates; use UTMs.

Paid waits for demonstrated comparison completion/return behavior, known costs/pricing and acceptable loss. Then propose narrow high-intent search over broad clinic-oriented Meta traffic. Define approved total loss cap, geography/exclusions, cost/activated account and pause criteria first. No justified CAC/budget forecast without contribution/conversion data. Existing ads not changed or profitability-reviewed.

Dependencies: founder time, engineering approval, accurate catalog/prices, legal facts, permissioned recordings/quotes, measurement/community rules. If engineering is delayed, distribute truthful tutorials/recordings with existing sample.

## 9. Verification limits

Verified live text/statuses, desktop screenshot, 20/42 sitemap pages, robots/llms, stored homepage indexing, available search/visit/vitals data, selected code/external sources. Not verified: all-page indexing, mobile interaction journey, fresh Google OAuth/paid calls, complete funnel/retention, GA4 delivery, sales/margins/ad economics, backlinks/current social reach, firewall logs, compliance/certifications. Search snippets showed stale homepage copy; fresh live fetch determined the audit. No execution occurred.
