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
    // Main-site-only pages 404 on the waitlist host (#55), no soft-404 landing.
    expect(prelaunchDecision({ ...base, host, pathname: "/meals" }).action).toBe("not-found");
    expect(prelaunchDecision({ ...base, host, pathname: "/" }).action).toBe("rewrite-coming-soon");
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

describe("public copy privacy", () => {
  it("does not name the cook in public app, component or lib copy", () => {
    // Cook's name is private between owner and team; public copy says
    // "our cook" / "our kitchen team". Name assembled to keep it out of repo.
    const fs = require("fs");
    const path = require("path");
    const needle = ["San", "dra"].join("");
    const roots = ["app", "components", "lib"];
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?|jsx?|md)$/.test(entry.name) && fs.readFileSync(full, "utf8").includes(needle)) hits.push(full);
      }
    };
    roots.forEach((r) => walk(path.join(process.cwd(), r)));
    expect(hits).toEqual([]);
  });
});
