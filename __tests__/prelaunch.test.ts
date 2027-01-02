import {
  isKnownRoute,
  isWaitlistHost,
  prelaunchDecision,
  prelaunchEnabled,
  previewPasswordMatches,
} from "@/lib/prelaunch";

const env = {
  PRELAUNCH_MODE: "true",
  WAITLIST_HOST: "waitlist.foodgeniemeals.ca",
  PREVIEW_PASSWORD: "spring-preview",
};
const base = {
  pathname: "/home",
  search: "",
  hasAccessToken: false,
  hasPreviewCookie: false,
  env,
};

describe("prelaunch gating", () => {
  it("is off unless PRELAUNCH_MODE is truthy", () => {
    expect(prelaunchEnabled({})).toBe(false);
    expect(prelaunchEnabled({ PRELAUNCH_MODE: "false" })).toBe(false);
    expect(prelaunchEnabled(env)).toBe(true);
    expect(
      prelaunchDecision({ ...base, host: "foodgeniemeals.ca", env: {} }).action
    ).toBe("pass");
  });

  it("redirects public main-domain visitors to the waitlist host, keeping UTMs", () => {
    expect(
      prelaunchDecision({
        ...base,
        host: "foodgeniemeals.ca",
        search: "?utm_source=ig&utm_medium=social",
      })
    ).toEqual({
      action: "redirect-waitlist",
      url: "https://waitlist.foodgeniemeals.ca/?utm_source=ig&utm_medium=social",
    });
    expect(
      prelaunchDecision({ ...base, host: "www.foodgeniemeals.ca", pathname: "/meals" })
        .action
    ).toBe("redirect-waitlist");
  });

  it("serves the landing on the waitlist host and legal pages pass", () => {
    expect(isWaitlistHost("waitlist.foodgeniemeals.ca:443", env)).toBe(true);
    expect(
      prelaunchDecision({ ...base, host: "waitlist.foodgeniemeals.ca", pathname: "/" })
        .action
    ).toBe("rewrite-coming-soon");
    expect(
      prelaunchDecision({
        ...base,
        host: "waitlist.foodgeniemeals.ca",
        pathname: "/subscribe",
      }).action
    ).toBe("not-found");
    for (const p of [
      "/coming-soon",
      "/first-chop",
      "/privacy",
      "/terms",
      "/cookies",
      "/refund",
      "/contact",
      "/faqs",
      "/admin",
      "/admin/login",
    ]) {
      expect(
        prelaunchDecision({ ...base, host: "waitlist.foodgeniemeals.ca", pathname: p })
          .action
      ).toBe("pass");
    }
  });

  it("signed-in and preview-cookie holders bypass on the main domain", () => {
    expect(
      prelaunchDecision({ ...base, host: "foodgeniemeals.ca", hasAccessToken: true })
        .action
    ).toBe("pass");
    expect(
      prelaunchDecision({ ...base, host: "foodgeniemeals.ca", hasPreviewCookie: true })
        .action
    ).toBe("pass");
  });

  it("never gates the API", () => {
    expect(
      prelaunchDecision({
        ...base,
        host: "foodgeniemeals.ca",
        pathname: "/api/proxy/waitlist",
      }).action
    ).toBe("pass");
  });

  it("preview password must match exactly and be configured", () => {
    expect(previewPasswordMatches("spring-preview", env)).toBe(true);
    expect(previewPasswordMatches("wrong", env)).toBe(false);
    expect(previewPasswordMatches("spring-preview", {})).toBe(false);
    expect(previewPasswordMatches(null, env)).toBe(false);
  });
});

import { isIndexableWaitlistRequest, waitlistUrl } from "@/lib/prelaunch";

describe("waitlist indexable prelaunch (approved Jan 1 2027)", () => {
  it("only the waitlist host is indexable while gated", () => {
    expect(isIndexableWaitlistRequest("waitlist.foodgeniemeals.ca", env)).toBe(true);
    expect(isIndexableWaitlistRequest("waitlist.foodgeniemeals.ca:443", env)).toBe(true);
    expect(isIndexableWaitlistRequest("www.foodgeniemeals.ca", env)).toBe(false);
    expect(isIndexableWaitlistRequest("foodgeniemeals.ca", env)).toBe(false);
    expect(isIndexableWaitlistRequest("waitlist.foodgeniemeals.ca", {})).toBe(false);
    expect(waitlistUrl(env)).toBe("https://waitlist.foodgeniemeals.ca");
  });
});

describe("non-string env/host regression", () => {
  it("boolean env and object host do not crash", () => {
    expect(prelaunchEnabled({ PRELAUNCH_MODE: true })).toBe(true);
    expect(prelaunchEnabled({ PRELAUNCH_MODE: false })).toBe(false);
    expect(isWaitlistHost({} as never, env)).toBe(false);
    expect(isWaitlistHost("waitlist.foodgeniemeals.ca", { WAITLIST_HOST: 42 })).toBe(false);
  });
});

describe("prelaunch CTA routing + auth gating (Jan 1 2027 bug)", () => {
  it("public /signup and /login on main domain redirect to waitlist", () => {
    for (const p of ["/signup", "/login", "/subscribe"]) {
      expect(prelaunchDecision({ ...base, host: "www.foodgeniemeals.ca", pathname: p }))
        .toEqual({ action: "redirect-waitlist", url: "https://waitlist.foodgeniemeals.ca/" });
    }
  });
  it("signed-in/preview still reach /signup and /login (bypass retained)", () => {
    for (const p of ["/signup", "/login"]) {
      expect(prelaunchDecision({ ...base, host: "www.foodgeniemeals.ca", pathname: p, hasAccessToken: true }).action).toBe("pass");
      expect(prelaunchDecision({ ...base, host: "www.foodgeniemeals.ca", pathname: p, hasPreviewCookie: true }).action).toBe("pass");
    }
  });
  it("CTA href goes to waitlist only when public flag on and signed out", async () => {
    const { prelaunchCtaHref } = await import("@/lib/prelaunch-cta");
    const old = process.env.NEXT_PUBLIC_PRELAUNCH_MODE;
    process.env.NEXT_PUBLIC_PRELAUNCH_MODE = "true";
    expect(prelaunchCtaHref("/subscribe")).toBe("https://waitlist.foodgeniemeals.ca/");
    expect(prelaunchCtaHref("/signup")).toBe("https://waitlist.foodgeniemeals.ca/");
    expect(prelaunchCtaHref("/subscribe", true)).toBe("/subscribe");
    process.env.NEXT_PUBLIC_PRELAUNCH_MODE = "false";
    expect(prelaunchCtaHref("/subscribe")).toBe("/subscribe");
    if (old === undefined) delete process.env.NEXT_PUBLIC_PRELAUNCH_MODE;
    else process.env.NEXT_PUBLIC_PRELAUNCH_MODE = old;
  });
});

describe("branded 404 for unknown paths (#55, #52 soft-404)", () => {
  const waitlist = "waitlist.foodgeniemeals.ca";
  const main = "www.foodgeniemeals.ca";

  it("waitlist host: unknown and main-site-only paths are not-found, root is the landing", () => {
    for (const p of ["/nonexistent-qa", "/login", "/meals", "/home", "/signup", "/first-chop/nope"]) {
      expect(prelaunchDecision({ ...base, host: waitlist, pathname: p }).action).toBe("not-found");
    }
    expect(prelaunchDecision({ ...base, host: waitlist, pathname: "/" }).action).toBe(
      "rewrite-coming-soon"
    );
  });

  it("main host: unknown paths are not-found, known gated paths still redirect to the waitlist", () => {
    for (const p of ["/nonexistent-qa", "/account", "/verify-email", "/meals/abc/def"]) {
      expect(prelaunchDecision({ ...base, host: main, pathname: p }).action).toBe("not-found");
    }
    for (const p of ["/", "/home", "/meals", "/meals/abc123", "/login", "/account/favourites", "/order-lookup"]) {
      expect(prelaunchDecision({ ...base, host: main, pathname: p }).action).toBe(
        "redirect-waitlist"
      );
    }
    expect(prelaunchDecision({ ...base, host: main, pathname: "/first-chop" })).toEqual({
      action: "redirect-waitlist",
      url: "https://waitlist.foodgeniemeals.ca/first-chop",
    });
    expect(prelaunchDecision({ ...base, host: main, pathname: "/admin/login" }).action).toBe("pass");
    expect(prelaunchDecision({ ...base, host: main, pathname: "/coming-soon" }).action).toBe("pass");
  });

  it("bypass holders pass the gate (middleware then 404s unknown paths)", () => {
    expect(
      prelaunchDecision({ ...base, host: main, pathname: "/nonexistent-qa", hasPreviewCookie: true })
        .action
    ).toBe("pass");
  });

  it("public assets serve on both hosts instead of soft-404ing", () => {
    for (const host of [waitlist, main]) {
      expect(
        prelaunchDecision({ ...base, host, pathname: "/images/assets/logo.png" }).action
      ).toBe("pass");
      expect(
        prelaunchDecision({ ...base, host, pathname: "/images/assets/home-hero.jpg" }).action
      ).toBe("pass");
    }
  });

  it("isKnownRoute matches real routes and rejects unknowns", () => {
    for (const p of ["/", "/home", "/meals/abc123", "/admin/orders/123", "/first-chop", "/order-lookup"]) {
      expect(isKnownRoute(p)).toBe(true);
    }
    for (const p of ["/nonexistent-qa", "/account", "/meals/abc/def", "/verify-email"]) {
      expect(isKnownRoute(p)).toBe(false);
    }
  });
});
