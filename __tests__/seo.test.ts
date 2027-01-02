/**
 * @jest-environment node
 */
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  SITE_URL,
  faqJsonLd,
  isPrelaunch,
  menuJsonLd,
  pageMetadata,
  restaurantJsonLd,
} from "@/lib/seo";

const ORIGINAL = { ...process.env };
afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe("prelaunch SEO switch", () => {
  it("prelaunch: robots disallows everything, sitemap empty, pages noindex", async () => {
    process.env.PRELAUNCH_MODE = "true";
    expect(isPrelaunch()).toBe(true);
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    await expect(sitemap()).resolves.toEqual([]);
    const meta = pageMetadata({ title: "Meals", description: "d", path: "/meals" });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it("launch: robots allows public, blocks private, sitemap lists routes", async () => {
    process.env.PRELAUNCH_MODE = "false";
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(isPrelaunch()).toBe(false);
    const r = robots();
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(JSON.stringify(r.rules)).toContain("/admin");
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/home`);
    expect(urls).toContain(`${SITE_URL}/weekly-menu`);
    expect(urls.some((u) => u.includes("/admin"))).toBe(false);
    const meta = pageMetadata({ title: "Meals", description: "d", path: "/meals" });
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/meals`);
    expect(meta.openGraph?.url).toBe(`${SITE_URL}/meals`);
  });
});

describe("structured data honesty", () => {
  it("restaurant JSON-LD asserts no address, phone or rating", () => {
    const ld = restaurantJsonLd() as Record<string, unknown>;
    expect(ld["@type"]).toBe("Restaurant");
    expect(ld.address).toBeUndefined();
    expect(ld.telephone).toBeUndefined();
    expect(ld.aggregateRating).toBeUndefined();
  });

  it("menu and FAQ JSON-LD are well-formed", () => {
    expect(menuJsonLd().hasMenuSection.hasMenuItem.length).toBeGreaterThan(5);
    const faq = faqJsonLd();
    expect(faq.mainEntity.length).toBeGreaterThan(3);
    expect(faq.mainEntity[0].acceptedAnswer.text.length).toBeGreaterThan(10);
  });
});
