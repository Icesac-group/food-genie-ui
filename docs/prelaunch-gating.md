# Pre-launch gating — waitlist subdomain, main site hidden

Goal (nedu, Jan 1 2027): public sees only the waitlist until launch;
the main site is not accessible to the public.

## How it works
- `waitlist.foodgenie.ca` serves the coming-soon landing (meal carousel +
  waitlist form) at every path; legal pages (`/privacy`, `/terms`,
  `/cookies`, `/refund`, `/contact`, `/faqs`) pass through.
- `foodgenie.ca` / `www` / the Vercel domain redirect public visitors to
  `https://waitlist.foodgenie.ca/` (UTM params preserved).
- Signed-in users (`accessToken` cookie) bypass, so admin + customer
  testing on the main domain keeps working.
- Team preview without an account: visit
  `https://foodgenie.ca/coming-soon?preview=<PREVIEW_PASSWORD>` once —
  sets a 30-day `fg_preview` cookie and lands on `/home`.
- `/api/*` is never gated (waitlist POST, health, Square proxy unaffected).
- While gated, every response carries `X-Robots-Tag: noindex, nofollow`
  and the landing page itself is `noindex`.
- Launch day: set `PRELAUNCH_MODE=false` (or remove it) in Vercel and
  redeploy. Optionally redirect the waitlist subdomain to the main site.

## Env vars (Vercel → Project → Settings → Environment Variables)
```
PRELAUNCH_MODE=true
WAITLIST_HOST=waitlist.foodgenie.ca
PREVIEW_PASSWORD=<choose a secret, share only with the team>
```
Server-only vars (no `NEXT_PUBLIC_` prefix). Redeploy after changing —
middleware reads them at request time on the new deployment.

## Vercel + DNS setup (nedu)
1. Vercel → food-genie-ui project → Settings → Domains:
   add `foodgenie.ca`, `www.foodgenie.ca`, and `waitlist.foodgenie.ca`
   to the SAME project (one deployment serves all hosts; middleware
   routes by Host header).
2. At your DNS provider, add the records Vercel shows, typically:
   - `A     @         76.76.21.21`
   - `CNAME www       cname.vercel-dns.com`
   - `CNAME waitlist  cname.vercel-dns.com`
   Use the exact values Vercel displays for your project.
3. Wait for Vercel to show all three domains Valid (SSL auto-issues).
4. Set the env vars above, redeploy, then verify:
   - Incognito `https://foodgenie.ca` → redirects to waitlist landing.
   - `https://waitlist.foodgenie.ca/?utm_source=ig` → landing, form works.
   - Signed in as admin on `foodgenie.ca` → full site + `/admin`.
   - Preview link above in incognito → full site for 30 days.

## Notes / limits
- This is a soft gate, not security: anyone with an account or the preview
  password sees the site; backend admin endpoints still enforce JWT role.
- Keep `PREVIEW_PASSWORD` out of chat/repos; rotate it if shared widely.
- Stacked on the waitlist PR (#32): merge that first, then this.
