import {
  ANALYTICS_CONSENT_KEY,
  UTM_LINKS,
  readAnalyticsConsent,
  storeAnalyticsConsent,
  trackEvent,
  trackWaitlistSignup,
} from "@/lib/analytics";

describe("analytics consent + events", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete (window as unknown as { gtag?: unknown }).gtag;
  });

  it("defaults to no consent, persists choice", () => {
    expect(readAnalyticsConsent()).toBeNull();
    storeAnalyticsConsent("denied");
    expect(window.localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBe("denied");
    expect(readAnalyticsConsent()).toBe("denied");
    storeAnalyticsConsent("granted");
    expect(readAnalyticsConsent()).toBe("granted");
  });

  it("events are no-ops without gtag, fire with it, no PII params", () => {
    expect(() => trackWaitlistSignup("hero", false)).not.toThrow();
    const gtag = jest.fn();
    (window as unknown as { gtag: jest.Mock }).gtag = gtag;
    trackWaitlistSignup("hero", false);
    expect(gtag).toHaveBeenCalledWith("event", "generate_lead", {
      method: "waitlist",
      placement: "hero",
    });
    trackWaitlistSignup("modal", true);
    expect(gtag).toHaveBeenCalledWith("event", "waitlist_signup_duplicate", {
      method: "waitlist",
      placement: "modal",
    });
    trackEvent("waitlist_modal_open", { placement: "hero" });
    const allParams = JSON.stringify(gtag.mock.calls);
    expect(allParams).not.toMatch(/@|email|phone|address/i);
  });

  it("UTM links point at waitlist host with source/medium/campaign", () => {
    for (const url of Object.values(UTM_LINKS)) {
      const u = new URL(url);
      expect(u.hostname).toBe("waitlist.foodgeniemeals.ca");
      expect(u.searchParams.get("utm_source")).toBeTruthy();
      expect(u.searchParams.get("utm_medium")).toBeTruthy();
      expect(u.searchParams.get("utm_campaign")).toBeTruthy();
    }
    expect(new URL(UTM_LINKS.partyQr).searchParams.get("utm_source")).toBe(
      "party_qr"
    );
  });
});
