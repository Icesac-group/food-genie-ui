import { prelaunchDecision } from "@/lib/prelaunch";
import { countBySource, reservationsToCsv } from "@/lib/api/first-chop";

const env = { PRELAUNCH_MODE: "true", WAITLIST_HOST: "waitlist.foodgeniemeals.ca" };
const base = { search: "", hasAccessToken: false, hasPreviewCookie: false, env };

describe("first chop + admin prelaunch routing", () => {
  it("serves reserve and admin on the waitlist host, gates the rest", () => {
    const host = "waitlist.foodgeniemeals.ca";
    expect(prelaunchDecision({ ...base, host, pathname: "/first-chop" }).action).toBe("pass");
    expect(prelaunchDecision({ ...base, host, pathname: "/admin/login" }).action).toBe("pass");
    expect(prelaunchDecision({ ...base, host, pathname: "/admin/waitlist" }).action).toBe("pass");
    expect(prelaunchDecision({ ...base, host, pathname: "/meals" }).action).toBe("rewrite-coming-soon");
  });

  it("redirects main-host reserve to waitlist host keeping UTMs, admin passes", () => {
    expect(
      prelaunchDecision({
        ...base, host: "foodgeniemeals.ca", pathname: "/first-chop",
        search: "?utm_source=instagram&utm_medium=social&utm_campaign=menu_vote",
      })
    ).toEqual({
      action: "redirect-waitlist",
      url: "https://waitlist.foodgeniemeals.ca/first-chop?utm_source=instagram&utm_medium=social&utm_campaign=menu_vote",
    });
    expect(prelaunchDecision({ ...base, host: "foodgeniemeals.ca", pathname: "/admin/login" }).action).toBe("pass");
    expect(prelaunchDecision({ ...base, host: "foodgeniemeals.ca", pathname: "/meals" }).action).toBe("redirect-waitlist");
  });
});

describe("reservation helpers", () => {
  it("counts by utm source first", () => {
    expect(countBySource([
      { utmSource: "instagram", source: "first-chop-page" },
      { utmSource: "instagram", source: "first-chop-page" },
      { source: "party_qr" },
      {},
    ])).toEqual([
      { source: "instagram", count: 2 },
      { source: "party_qr", count: 1 },
      { source: "website", count: 1 },
    ]);
  });

  it("exports CSV with formula-injection guard", () => {
    const csv = reservationsToCsv([{
      id: "1", name: "=cmd", email: "a@example.com", phone: "647",
      dishInterests: ["jollof", "egusi"], status: "reserved",
      utmSource: "instagram", createdAt: "2027-01-02T00:00:00Z",
    }]);
    expect(csv).toContain("'=cmd");
    expect(csv).toContain("jollof;egusi");
    expect(csv.split("\r\n")[0]).toContain("dish_interests");
  });
});
