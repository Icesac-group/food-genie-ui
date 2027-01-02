# FoodGenie: tracking visits + SEO performance

Prepared 2027-01-02. Site: waitlist.foodgeniemeals.ca (indexable
pre-launch) + www.foodgeniemeals.ca (gated, noindex until launch).

## Current state (checked 2027-01-02)

Already live in code:
- Host-aware `robots.txt` + `sitemap.xml`: waitlist host crawlable with
  its own sitemap (homepage only pre-launch); main host disallow-all +
  empty sitemap while `PRELAUNCH_MODE=true`; launch flips both.
- Canonical URLs, OpenGraph/Twitter, JSON-LD (Organization/Restaurant/
  WebSite/Menu/FAQ), per-page + per-meal metadata. No invented address,
  phone, rating or prices.
- Waitlist form already captures `utm_source/medium/campaign` + placement
  into the backend `source` field, so signups are attributable per link
  even before GA exists.
- Search Console: Domain property for foodgeniemeals.ca added Jan 1,
  verification TXT added at Register.ca and seen in public DNS late
  Jan 1, but verification had failed twice that night (DNS propagation).
  **Retry verification + submit sitemap is still outstanding.**
- No Google Business Profile yet (pending kitchen address/service area).

Missing until this PR:
- Any visit analytics at all: no GA4, no Vercel Analytics, no pixel.
  Nothing counted visits, sources, or waitlist conversion rate.

## What this PR adds (code, safe before accounts exist)

- `@vercel/analytics` + `@vercel/speed-insights` in root layout:
  cookieless page views, referrers, countries, devices, Core Web
  Vitals. Needs the dashboard toggle below to start collecting.
- GA4, consent-gated: loads only after visitor taps Accept, only when
  `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set in Vercel. Ads storage /
  personalisation / Google signals off, IP anonymised, no PII in
  events. Decline is remembered; no banner shows until the ID exists.
- Events: `generate_lead` (waitlist signup, with placement),
  `waitlist_signup_duplicate`, `waitlist_modal_open`, SPA `page_view`.
- Privacy page: analytics/cookies section matching the above.
- `UTM_LINKS` in `lib/analytics.ts`: canonical tracked links (below).

## Setup steps (nedu, no spend; ~20 minutes total)

1. **Search Console (do first, free, already half done)**
   - search.google.com/search-console > foodgeniemeals.ca Domain
     property > Verify (TXT already in DNS; if it still fails, confirm
     Register.ca hosts DNS and the TXT value matches exactly).
   - Sitemaps > submit `https://waitlist.foodgeniemeals.ca/sitemap.xml`.
   - URL Inspection > `https://waitlist.foodgeniemeals.ca/` >
     Request indexing.
   - Launch day only: submit `https://www.foodgeniemeals.ca/sitemap.xml`
     after `PRELAUNCH_MODE=false` redeploy.
2. **Vercel Analytics (free Hobby tier)**
   - Vercel project food-genie-ui > Analytics tab > Enable Web
     Analytics; Speed Insights tab > Enable. Redeploy (merging this PR
     does it). Data appears within a day of real visits.
3. **GA4 (free; account creation needs nedu approval)**
   - analytics.google.com > Create account "FoodGenie", property
     "foodgeniemeals.ca", timezone America/Toronto, currency CAD.
   - Data stream: Web, `https://waitlist.foodgeniemeals.ca`, name
     "FoodGenie web". Copy the Measurement ID (`G-...`).
   - Vercel > Settings > Environment Variables (Production):
     `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-...`, redeploy.
   - GA4 > Admin > Data settings: turn OFF Google signals + ads
     personalisation to match the consent banner promise.
   - GA4 > Events: mark `generate_lead` as a key event (conversion).
   - Link GA4 to Search Console (Admin > Product links) so queries
     show beside behaviour.
4. **Verify**: visit waitlist with `?utm_source=test`, tap Accept,
   GA4 Realtime shows you; submit a test waitlist signup, Realtime
   shows `generate_lead`. Vercel Analytics shows the visit next day.
   Delete the test signup in admin afterwards.

## Tracked links (use these exact UTMs everywhere)

| Where | Link |
|---|---|
| Instagram bio | `https://waitlist.foodgeniemeals.ca/?utm_source=instagram&utm_medium=social&utm_campaign=waitlist_launch&utm_content=bio` |
| IG menu-vote post | `...?utm_source=instagram&utm_medium=social&utm_campaign=menu_vote&utm_content=carousel` |
| Party QR card | `...?utm_source=party_qr&utm_medium=offline&utm_campaign=first_chop_pack&utm_content=qr_card` |
| TikTok bio | `...?utm_source=tiktok&utm_medium=social&utm_campaign=waitlist_launch&utm_content=bio` |
| Waitlist email | `...?utm_source=waitlist_email&utm_medium=email&utm_campaign=first_chop_pack` |
| Meta ads (when approved) | `utm_source=meta&utm_medium=paid_social&utm_campaign=<test_name>` |

Note: the Jan 2 party QR card already printed without UTMs still works
and counts as direct/referral; use the party_qr link on the next card.

## Weekly dashboard (15 min, same day each week)

Visits (Vercel Analytics + GA4):
- Visitors, page views, top referrers, top UTM source/medium/campaign.
- Waitlist conversion: `generate_lead` count / visitors; modal opens
  vs signups (form friction); signups by placement + UTM (backend
  `source` field is the ground truth, GA is consent-sampled).
- Party/IG attribution: party_qr + instagram sessions and signups.

SEO (Search Console, Performance report):
- Impressions, clicks, CTR, average position; queries (watch:
  "nigerian food toronto", "egusi soup toronto", "okpa toronto",
  "foodgenie"); pages indexed (Coverage/Pages report).
- Expect near-zero for the first 1-2 weeks on a fresh domain; trend
  matters, not day one. Main site stays noindex until launch by design.

Speed (Speed Insights): LCP/INP/CLS on waitlist page, mobile first;
carousel images are the likely LCP cost if it flags.

Decisions this feeds: which channel earns the next post/ad dollar,
whether menu-vote traffic converts, when waitlist hits the 100-person
validation target, and launch-day indexing health.
