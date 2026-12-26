# 90-day visitor-growth and acquisition plan

Audit: 26 December 2026. Proposed execution: 28 December–27 March 2027. Research only; no app edits, publication, connections, campaign changes or spending. Execution requires separate approval.

## 1. Strategic recommendation

**Resolve the audience mismatch before acquiring more traffic.** The requested audience is developers, voice engineers, product managers and voice-application teams. The live homepage instead sells clinic appointment booking; its primary actions lead to clinic onboarding and the clinic website demo. The studio appears near the bottom.

Propose a dedicated, indexable developer destination, such as `/voice-ai-playground`, prominently linked from the homepage. Send technical distribution there. Preserve clinic pages and their search traffic; a wholesale homepage change is a separate business decision. Keep the existing brand, Conversational Flows Studio, distinguishing it from the Mirai clinic service.

Priorities: developer destination and credible proof → activation measurement and speed → useful tutorials/comparisons → distribution and repeat usage → gated paid tests.

Assumptions: founder-led, 8–12 hours/week, English/global technical audience with India/Indic-speech expertise. Capacity, geography and studio monetization need confirmation before execution.

## 2. Current-state audit

| Area | Verified this turn | Consequence |
|---|---|---|
| Positioning | Homepage title: “Conversational Doctor Appointment Booking for Clinics \| Mirai”; clinic H1/navigation | Wrong destination for developer acquisition |
| Funnel | `/demo` 200; signed-out `/playground` leads to `/auth?next=%2Fplayground` | Landing → sample → sign-in → real comparison |
| Demo | Banner/source say replies, audio and metrics are illustrative; no guest microphone/provider use | Never promote as a free live provider benchmark; retain sign-in for real AI usage |
| Clarity | Sample also says “Turn on the mic below and say hello” | Clarify controls; show a recording of actual live use |
| Legal | `/privacy`, `/terms` 200; November 2026, clinic-focused | Expand to verified studio accounts, audio, providers, keys, charges and deletion |
| Trust | `/about`, `/contact`, `/security`, `/docs`, `/changelog` all genuine 404s | Prioritize About/Docs/factual Security; Contact already exists at `/#contact-us` |
| Proof | Homepage examples labeled illustrative; clinic directory exists | Not evidence of developer testimonials or paying users |
| SEO | robots/sitemap 200; 42 same-domain URLs; unknown URL 404; 20 pages sampled | No universal crawl/canonical/rendering blocker found; not all pages' indexing checked |
| Discovery | Substantial homepage text without JavaScript; canonical/OG/Twitter/schema present; `/llms.txt` clinic-focused | Add developer public content and relevant internal links; not private sessions |

Shared social-image wording is clinic-oriented on the studio demo. Propose studio-specific screenshots/metadata. About needs verified ownership/support; Docs needs access, modes, keys/credits, metrics and errors; Security must state actual practices, not invented certifications. Changelog should record real changes. These improve evaluation, not guarantee rankings.

## 3. Baselines: visits, search and performance

**Analytics, 28 Nov–25 Dec:** 857 visits, 1,135 pageviews, 1.32 pages/visit. Visits are sessions, not people. Attribution: ads 411, direct 320, social 77, search 46, AI 1, referral 2. Direct is unattributed. Search includes 15 `accounts.google.com` referrals: not all 46 represent organic discovery.

Top pages by visits: ROI calculator 457, home 219, web assistant 62, integrations 55. Of ads-attributed visits, 401 visited the clinic ROI calculator. Page counts overlap and are not funnels. These totals cannot identify owners/customers/qualified developers; existing ads do not validate studio demand.

**Search Console, 25 Nov–22 Dec:** 15 clicks, 108 impressions, 13.9% CTR. Nine clicks to Hanvi's clinic profile; six to home. Home is “Submitted and indexed,” crawled 22 Dec, apex HTTPS canonical. Google AI Overviews/AI Mode combined: two clicks/21 impressions, already included. Not ChatGPT/Claude/Gemini-app citations. Previous 28 days: 0 clicks/12 impressions; too small for causal conclusions.

**Real-visitor p75, 28 Nov–26 Dec, with reading counts:**

| Page | LCP | FCP | INP | CLS |
|---|---|---|---|---|
| Home | 3.99 s (144) | 4.32 s (170) | 216 ms (74) | 0.0017 (155) |
| ROI calculator | 3.24 s (303) | 3.34 s (330) | 304 ms (60) | 0 (448) |
| Good target | ≤2.5 s | ≤1.8 s | ≤200 ms | ≤0.1 |

Loading misses good thresholds; stability is good. Different sample sets mean these p75s are not one additive timeline. Home TTFB: 2.54 s (199). Investigate delivery/server response, then fonts/scripts/main-thread work. Source shows external font CSS, analytics and a globally mounted assistant: candidates, not confirmed causes. Do not assume resizing Cloud fixes this. Voice-response latency is separate. Demo/playground lack enough recent samples to rate; no lab PageSpeed score obtained.

## 4. Developer conversion journey

Proposed promise: **“Compare voice-AI stacks before you build.”** Explain real agents after sign-in, STT/model/TTS changes, quality/latency/estimated cost, supported providers and current access/key/credit requirements. Primary action: “Explore sample comparison”; secondary: “Run a real comparison.” Add a 60–90-second real-use recording and methodology/limitations.

North star: weekly distinct accounts completing a real two-stack comparison, excluding staff and samples. Activation: two configurations each complete three successful real turns in one comparison session. Failed comparisons count as errors, not activation.

Measure landing → sample → sign-up → real session → completed comparison → seven-day return, plus microphone denial/provider errors/time to first successful turn. Never send secrets/audio/transcript content to marketing analytics.

GA4/Meta and clinic event helpers exist in source; delivery was not verified. Lovable custom-event discovery returned no events for 19–26 Dec or 28 Nov–5 Dec, which does not prove GA4 events are absent. Developer activation/retention/revenue remain unknown. Current visit tables cannot join people across visits; account-based retention needs appropriate separate measurement.

## 5. Content and target intent

Semrush US estimates/month: “voice ai platform” 1,300; “text to speech comparison” 20; “speech to text benchmark” 10; “voice agent latency” 10. India: platform 590, TTS comparison 10. Other exact terms lack data: unknown, not zero. US/India estimates are not global demand. Exact-term SERP tools returned no data; web research found Pipecat, Artificial Analysis and LatencyGrid addressing the category.

| Topic | Intent and useful original contribution |
|---|---|
| Voice AI playground / compare stacks | Product evaluation: dedicated landing/access explanation |
| Measure voice-agent latency | Implementation: end-of-speech → audible response, stages, p50/p95/errors |
| STT–LLM–TTS vs speech-to-speech | Architecture: interruptions, tools, cost and constraints |
| Deepgram vs Whisper | Selection: streaming/finalization vs batch, supported endpoints |
| TTS comparison for voice agents | Selection: same script, first audio, quality rubric/current costs |
| Hindi/Telugu code-switching | Niche engineering: Sarvam vs supported alternatives, names/numbers |
| Voice-agent cost/minute worksheet | Budgeting: audio, tokens, silence/retries/currency—not clinic ROI |
| Browser voice tutorial/debugging | Implementation: permissions, cancellation, streaming/settings |

Publish 6–8 substantive pieces, not thin vendor-page volume. Include author/date, models/versions, region, sample size, definitions, price sources/date, failures and non-private results. Label 20–30 repeated turns preliminary; never claim definitive rankings or derive measured end-to-end latency from illustrative stage estimates. Methodology reference: [Pipecat benchmark](https://github.com/pipecat-ai/stt-benchmark/). Category example: [LatencyGrid](https://latencygrid.dev/), checked with December results; neither proves this product's performance.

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

## 7. Distribution and AI discovery

**YouTube:** four focused walkthroughs plus six clips. Show the result early, real screen/audio/settings/caveats, chapters and tracked tutorial/demo links. Measure qualified starts, not views alone.

**LinkedIn:** founder trade-off charts, debugging lessons and PM evaluation checklists; one specific question per post. Current reach/followers unverified. **DEV:** useful adapted tutorials, original canonical where supported, sources/AI disclosure; [conduct rules](https://dev.to/code-of-conduct) checked, promotion eligibility/activity not established.

**Hacker News:** [Show HN rules](https://news.ycombinator.com/showhn.html) checked: usable work, preferably low signup barriers, not a landing page; no solicited upvotes. Do not bypass paid-use sign-in. **Voice Agent Index:** [submission page](https://voiceagentindex.com/submit/) checked: email category/pricing/setup/docs/evidence; manual review, no inclusion guarantee; fee unverified.

**Partners:** five personalized benchmark-reproduction/tutorial pitches to relevant framework/provider educators; target one collaboration, not generic link exchanges. [LiveKit docs](https://docs.livekit.io/) checked for technical fit; community access/rules unverified. Reddit rules could not be fetched; obtain moderator permission before promotion.

**AI search:** direct answers in crawlable text, stable headings/tables/dates/authors/limitations/source links; landing → docs → comparisons → demos. Maintain public sitemap/llms guidance. Weekly manual fixed 10-prompt checks across ChatGPT/Claude/Gemini, logging citations/date/search mode; directional, not guaranteed rankings. Official guidance: [Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI](https://developers.openai.com/api/docs/bots), [Claude](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). Search access differs from training permission; wildcard robots permits crawling, firewall access unverified. llms.txt alone is no citation guarantee; MCP integration is not search acquisition.

## 8. Targets, experiments and gates

Establish a developer-qualified baseline in weeks 1–2; do not compare it directly to 857 mixed visits. Provisional day-90 targets—not forecasts—final-28-day qualified visits 100–250, sign-ups 10–25, activated accounts 5–15, seven-day repeat accounts 2–5; 6–8 pieces, four videos, 3–5 earned relevant mentions/links. Separate accounts from sessions. GSC target 30–60 total clicks/final 28 days versus 15 now; report developer clicks separately. Indexing/citations not promised.

Low-cost tests: five usability sessions; sequential test of two landing promises; one tutorial/video topic test; one guided benchmark session; five partner pitches. At low volume, use interviews/directional changes, not spurious A/B significance. Review weekly by source/content, counts before rates; use UTMs consistently.

Paid acquisition waits for demonstrated comparison completion/return behavior, known access costs/pricing and acceptable loss. Then propose narrow high-intent search rather than broad clinic-oriented Meta traffic. Define approved total loss cap, geography, exclusions, cost/activated account and pause rules first. No justified CAC/budget forecast without customer contribution/conversion data. Existing ads were not changed or reviewed for profitability.

Dependencies: founder time, engineering approval, accurate catalog/prices, legal facts, permissioned recordings/quotes, measurement/community rules. If engineering is delayed, share truthful tutorials/recordings with the existing sample rather than claim live usage.

## 9. What was not verified

Verified: live statuses/text, desktop screenshot, 20/42 sitemap pages, robots/llms, stored homepage indexing, available search/visit/vitals data, selected source/external references. Not verified: all-page indexing, mobile interaction journey, fresh Google OAuth/paid calls, complete funnel/retention, GA4 delivery, sales/margins/ad economics, backlinks/current social reach, firewall logs, compliance/certifications. Search snippets showed stale homepage copy; fresh live content determined this audit. No execution occurred.
