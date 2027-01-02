import {
  isWaitlistHost,
  prelaunchDecision,
  prelaunchEnabled,
  previewPasswordMatches,
} from "@/lib/prelaunch";

const env = {
  PRELAUNCH_MODE: "true",
  WAITLIST_HOST: "waitlist.foodgenie.ca",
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
      prelaunchDecision({ ...base, host: "foodgenie.ca", env: {} }).action
    ).toBe("pass");
  });

  it("redirects public main-domain visitors to the waitlist host, keeping UTMs", () => {
    expect(
      prelaunchDecision({
        ...base,
        host: "foodgenie.ca",
        search: "?utm_source=ig&utm_medium=social",
      })
    ).toEqual({
      action: "redirect-waitlist",
      url: "https://waitlist.foodgenie.ca/?utm_source=ig&utm_medium=social",
    });
    expect(
      prelaunchDecision({ ...base, host: "www.foodgenie.ca", pathname: "/meals" })
        .action
    ).toBe("redirect-waitlist");
  });

  it("serves the landing on the waitlist host and legal pages pass", () => {
    expect(isWaitlistHost("waitlist.foodgenie.ca:443", env)).toBe(true);
    expect(
      prelaunchDecision({ ...base, host: "waitlist.foodgenie.ca", pathname: "/" })
        .action
    ).toBe("rewrite-coming-soon");
    expect(
      prelaunchDecision({
        ...base,
        host: "waitlist.foodgenie.ca",
        pathname: "/subscribe",
      }).action
    ).toBe("rewrite-coming-soon");
    for (const p of ["/coming-soon", "/privacy", "/terms", "/cookies"]) {
      expect(
        prelaunchDecision({ ...base, host: "waitlist.foodgenie.ca", pathname: p })
          .action
      ).toBe("pass");
    }
  });

  it("signed-in and preview-cookie holders bypass on the main domain", () => {
    expect(
      prelaunchDecision({ ...base, host: "foodgenie.ca", hasAccessToken: true })
        .action
    ).toBe("pass");
    expect(
      prelaunchDecision({ ...base, host: "foodgenie.ca", hasPreviewCookie: true })
        .action
    ).toBe("pass");
  });

  it("never gates the API", () => {
    expect(
      prelaunchDecision({
        ...base,
        host: "foodgenie.ca",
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
