// FoodGenie analytics (Jan 2 2027): GA4 (consent-gated, env-configured)
// + Vercel Web Analytics / Speed Insights (cookieless, in layout).
// No measurement ID in code: set NEXT_PUBLIC_GA_MEASUREMENT_ID in Vercel
// after creating the GA4 property. Without it, GA never loads and events
// are no-ops, so this ships safely before the account exists.
// Never send personal data (name/email/phone/address) as event params.

export const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ""
).trim();

export const ANALYTICS_CONSENT_KEY = "fg-analytics-consent";

export type AnalyticsConsent = "granted" | "denied" | null;

export function readAnalyticsConsent(): AnalyticsConsent {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export function storeAnalyticsConsent(v: "granted" | "denied") {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, v);
  } catch {
    // Private mode etc: consent just won't persist.
  }
}

type Gtag = (...args: unknown[]) => void;

function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { gtag?: Gtag };
  return typeof w.gtag === "function" ? w.gtag : null;
}

/** Fire a GA4 event if GA is loaded (consent granted + ID set). */
export function trackEvent(
  name: string,
  params: Record<string, string | number | boolean> = {}
) {
  gtag()?.("event", name, params);
}

/** SPA route-change page view (initial load is sent by gtag config). */
export function trackPageView(path: string) {
  if (!GA_MEASUREMENT_ID) return;
  gtag()?.("event", "page_view", { page_path: path });
}

export function trackWaitlistSignup(placement: string, alreadyOnList: boolean) {
  trackEvent(alreadyOnList ? "waitlist_signup_duplicate" : "generate_lead", {
    method: "waitlist",
    placement,
  });
}

export function trackWaitlistModalOpen(placement: string) {
  trackEvent("waitlist_modal_open", { placement });
}

/** Canonical UTM links for offline/QR/social so sources stay comparable. */
export const UTM_LINKS = {
  instagramBio:
    "https://waitlist.foodgeniemeals.ca/?utm_source=instagram&utm_medium=social&utm_campaign=waitlist_launch&utm_content=bio",
  instagramMenuVote:
    "https://waitlist.foodgeniemeals.ca/?utm_source=instagram&utm_medium=social&utm_campaign=menu_vote&utm_content=carousel",
  partyQr:
    "https://waitlist.foodgeniemeals.ca/?utm_source=party_qr&utm_medium=offline&utm_campaign=first_chop_pack&utm_content=qr_card",
  tiktokBio:
    "https://waitlist.foodgeniemeals.ca/?utm_source=tiktok&utm_medium=social&utm_campaign=waitlist_launch&utm_content=bio",
  waitlistEmail:
    "https://waitlist.foodgeniemeals.ca/?utm_source=waitlist_email&utm_medium=email&utm_campaign=first_chop_pack",
} as const;
