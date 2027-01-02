# Pre-launch gating — waitlist subdomain, main site hidden

Goal (nedu, Jan 1 2027): public sees only the waitlist until launch;
the main site is not accessible to the public.

## How it works
- `waitlist.foodgeniemeals.ca` serves the coming-soon landing (meal carousel +
  waitlist form) at every path; legal pages (`/privacy`, `/terms`,
  `/cookies`, `/refund`, `/contact`, `/faqs`) pass through.
- `foodgeniemeals.ca` / `www` / the Vercel domain redirect public visitors to
  `https://waitlist.foodgeniemeals.ca/` (UTM params preserved).
- Signed-in users (`accessToken` cookie) bypass, so admin + customer
  testing on the main domain keeps working.
- Team preview without an account: visit
  `https://foodgeniemeals.ca/coming-soon?preview=<PREVIEW_PASSWORD>` once —
  sets a 30-day `fg_preview` cookie and lands on `/home`.
- `/api/*` is never gated (waitlist POST, health, Square proxy unaffected).
- While gated, every response carries `X-Robots-Tag: noindex, nofollow`
  and the landing page itself is `noindex`.
- Launch day: set `PRELAUNCH_MODE=false` (or remove it) in Vercel and
  redeploy. Optionally redirect the waitlist subdomain to the main site.

## Env vars (Vercel → Project → Settings → Environment Variables)
```
PRELAUNCH_MODE=true
WAITLIST_HOST=waitlist.foodgeniemeals.ca
PREVIEW_PASSWORD=<choose a secret, share only with the team>
```
Server-only vars (no `NEXT_PUBLIC_` prefix). Redeploy after changing —
middleware reads them at request time on the new deployment.

## Vercel + DNS setup (nedu)
1. Vercel → food-genie-ui project → Settings → Domains:
   add `foodgeniemeals.ca`, `www.foodgeniemeals.ca`, and `waitlist.foodgeniemeals.ca`
   to the SAME project (one deployment serves all hosts; middleware
   routes by Host header).
2. At your DNS provider, add the records Vercel shows, typically:
   - `A     @         76.76.21.21`
   - `CNAME www       cname.vercel-dns.com`
   - `CNAME waitlist  cname.vercel-dns.com`
   Use the exact values Vercel displays for your project.
3. Wait for Vercel to show all three domains Valid (SSL auto-issues).
4. Set the env vars above, redeploy, then verify:
   - Incognito `https://foodgeniemeals.ca` → redirects to waitlist landing.
   - `https://waitlist.foodgeniemeals.ca/?utm_source=ig` → landing, form works.
   - Signed in as admin on `foodgeniemeals.ca` → full site + `/admin`.
   - Preview link above in incognito → full site for 30 days.

## Notes / limits
- Domain corrected Jan 1 2027: the real domain is `foodgeniemeals.ca`
  (main `foodgeniemeals.ca` + `www.foodgeniemeals.ca`, waitlist
  `waitlist.foodgeniemeals.ca`), not `foodgenie.ca`. Site email references
  were aligned to `order@foodgeniemeals.ca` (footer, legal, privacy,
  refund, careers, coming-soon) and `support@foodgeniemeals.ca` (contact)
  — confirm those mailboxes exist / MX is set up before launch, or tell
  us the real mailbox domain if it differs.
- This is a soft gate, not security: anyone with an account or the preview
  password sees the site; backend admin endpoints still enforce JWT role.
- Keep `PREVIEW_PASSWORD` out of chat/repos; rotate it if shared widely.
- Stacked on the waitlist PR (#32): merge that first, then this.


## Waitlist indexable pre-launch (approved Jan 1 2027)

- `waitlist.foodgeniemeals.ca` is indexable while `PRELAUNCH_MODE=true`:
  robots allow (private paths still disallowed), sitemap lists only the
  landing, landing metadata is index/follow with canonical
  `https://waitlist.foodgeniemeals.ca/`, and no `X-Robots-Tag: noindex`
  header is sent on that host.
- Main domain stays gated + noindex: public visitors redirect to the
  waitlist host, robots disallow all, sitemap empty.
- Submit `https://waitlist.foodgeniemeals.ca/sitemap.xml` in Search Console
  pre-launch; submit the main sitemap only after launch day
  (`PRELAUNCH_MODE=false` + redeploy).
- Coordination note: PR #34 gating merged into the waitlist branch, not
  main, so gating + this indexing change land together in the follow-up PR
  from main. PR #35 SEO is already in main; middleware matcher keeps the
  robots/sitemap/OG exclusions from #35.

## CTA routing (Jan 1 2027)
Set `NEXT_PUBLIC_PRELAUNCH_MODE=true` alongside `PRELAUNCH_MODE=true` (and
`NEXT_PUBLIC_WAITLIST_HOST=waitlist.foodgeniemeals.ca`), then redeploy. While
on, public Get Started / Build Your Week / Sign Up / Log In CTAs go to the
waitlist landing; signed-in users keep normal targets. Middleware also
redirects public `/signup`, `/login` and `/subscribe` on the main domain to
the waitlist host. Launch day: set both flags false and redeploy.
