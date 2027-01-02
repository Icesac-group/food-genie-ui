# FoodGenie SEO: foodgenie.shop to foodgeniemeals.ca

Prepared 2027-01-01. Launching this spring in Toronto; main site gated
prelaunch, waitlist on waitlist.foodgeniemeals.ca.

## What the old site looks like now (checked 2027-01-01)

- `site:foodgenie.shop` returns no indexed pages, and branded searches
  surface the Instagram account (@thefoodgenie.ca) and unrelated
  FoodGenie sites, not the Shopify store. The lapsed Shopify subscription
  has effectively deindexed foodgenie.shop.
- Practical meaning: there is little ranking equity left to transfer.
  Treat foodgeniemeals.ca as a fresh domain and win the searches again
  with better pages than competitors, rather than expecting a migration
  bounce. Any 301s from foodgenie.shop are still worth doing (below) for
  old links, bookmarks, Instagram bio history and any residual signals.
- Competitors currently ranking for Nigerian food Toronto delivery /
  meal prep searches include Holly's Kitchen, Ulo Foods (7-meal plan,
  Thursday order cutoff, Toronto delivery) and Lasgidi Kitchen
  (Mississauga). Their pages lead with dish names, prices and delivery
  area in titles and headings. FoodGenie's edge: weekly subscription,
  rare dishes (ewedu, okpa, bitterleaf), Monday and Thursday freshness.

## What shipped in code (this PR)

- `lib/seo.ts`: canonical site URL (NEXT_PUBLIC_SITE_URL, default
  https://www.foodgeniemeals.ca), titles/descriptions/keywords,
  OpenGraph + Twitter cards, JSON-LD Organization / Restaurant /
  WebSite / Menu, FAQ JSON-LD on /faqs. No invented address, phone,
  rating or prices in structured data.
- Per-page metadata for /home, /meals, /weekly-menu, /about-us,
  /how-it-works, /faqs, /contact, /subscribe, and dynamic meal-page
  metadata from the API on /meals/[id] (dish-search landing pages).
- `app/robots.ts` + `app/sitemap.ts` driven by the same PRELAUNCH_MODE
  flag as prelaunch gating:
  - PRELAUNCH_MODE=true: robots disallow all, sitemap empty, every page
    noindex. The gated site cannot be indexed before launch.
  - PRELAUNCH_MODE=false (launch day, one switch + redeploy): public
    routes indexable, /admin /account /login /signup
    /order-confirmation /api disallowed, sitemap lists public routes
    plus every meal detail page from the API.
- Middleware matcher now excludes robots.txt, sitemap.xml and the OG
  image route so crawlers are not redirected to /home. (If the
  prelaunch-gating PR also edits middleware.ts, merge order may need a
  trivial conflict resolution in the matcher line only.)
- Branded OpenGraph image at /opengraph-image.

## Redirect strategy for foodgenie.shop (needs nedu)

Only if nedu still controls the foodgenie.shop domain/registrar:

1. Point foodgenie.shop (and www) at a redirect: every path 301 to the
   closest foodgeniemeals.ca equivalent, e.g. / -> /home,
   /products/* and /collections/* -> /meals, /pages/* -> /about-us or
   /faqs, anything unknown -> /home. Keep the 301s for at least 12
   months.
2. Easiest hosts: registrar domain forwarding with path forwarding, or
   add foodgenie.shop to the Vercel project and use redirect rules.
   Do not reactivate Shopify just for redirects unless the waitlist
   recovery needs it; the Google Sheets waitlist is already recovered.
3. Update every profile link (Instagram bio, TikTok, Facebook, X,
   Google Business Profile) to foodgeniemeals.ca, waitlist subdomain
   until launch.
4. In Google Search Console, add both domains; if foodgenie.shop still
   has a verified property with data, use Change of Address after the
   301s are live. If it has no data, skip it, nothing to move.

## Google Search Console setup (nedu, ~15 minutes)

1. search.google.com/search-console, add a Domain property for
   foodgeniemeals.ca, verify with the DNS TXT record at Register.ca
   (same place the Vercel A/CNAME records went; do not touch those).
2. Also add waitlist.foodgeniemeals.ca as a URL-prefix property if the
   waitlist landing should be indexable prelaunch; submit its URL for
   indexing so "FoodGenie Toronto" finds the waitlist before launch.
   Decide deliberately: indexing the waitlist is good, indexing the
   gated main site is not, and this PR keeps the main site noindex
   while PRELAUNCH_MODE=true.
3. Launch day: PRELAUNCH_MODE=false, redeploy, then in Search Console
   submit https://www.foodgeniemeals.ca/sitemap.xml, request indexing
   for /home, /meals and /weekly-menu, and check Coverage weekly for
   the first month.
4. Create/claim the Google Business Profile (service-area business,
   Toronto/GTA, no public address until the kitchen address is final)
   and link it to the site; local pack results matter for
   "Nigerian food near me" searches. Add real photos, hours and the
   menu link. Never buy reviews; ask founding customers honestly.

## Content plan: trending Nigerian food searches, Toronto

Publish on the site (blog or guides section, post-launch) and mirror as
reels. One page per search intent, dish name + Toronto in title/H1,
real photos, internal links to /meals and /weekly-menu:

1. "Where to get ewedu in Toronto" and "okpa in Toronto" (rare-dish
   searches competitors barely cover; the waitlist carousel already
   proved interest).
2. "Nigerian meal prep Toronto" and "weekly Nigerian meals delivered"
   (the subscription page itself, comparison vs cooking and vs
   delivery apps at $25-35 a meal).
3. Dish guides: "What is egusi soup", "bitterleaf soup explained",
   "beans and yam (ewa ati isu)", "ofada rice and ayamase", each with
   how FoodGenie cooks it and reheat/storage guidance.
4. "Jollof rice delivery Toronto" and party-tray/catering page once
   catering is real (owambe, office lunch, church events).
5. Neighbourhood pages only when delivery truly covers them
   (Scarborough, North York, Etobicoke, Mississauga, Brampton):
   "Nigerian food delivery in Scarborough". No doorway pages for areas
   not served.
6. Seasonal: Ramadan iftar meals, Christmas/New Year party jollof,
   summer owambe season, back-to-school student meal plans.

Cadence: 2 pages a month plus weekly-menu updates (the menu page
changing weekly is itself fresh content). Track queries in Search
Console and write the next page from real impressions, not guesses.

## Launch-day SEO checklist

- [ ] PRELAUNCH_MODE=false in Vercel, redeploy, confirm /robots.txt
      allows crawling and /sitemap.xml lists routes + meals.
- [ ] Confirm canonical host: www vs apex. Vercel currently redirects
      apex to www; NEXT_PUBLIC_SITE_URL must match the final host.
- [ ] Search Console sitemap submitted, indexing requested.
- [ ] foodgenie.shop 301s live (if domain controlled), profile links
      updated, Google Business Profile live with menu link.
- [ ] Real menu, prices and dish photos replacing samples; meal pages
      then carry real descriptions for dish searches.
- [ ] order@foodgeniemeals.ca mailbox exists before it is published in
      structured data and footer (Register.ca showed no email service
      on 2027-01-01).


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
