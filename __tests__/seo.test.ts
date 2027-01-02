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
  waitlistMetadata,
} from "@/lib/seo";

const ORIGINAL = { ...process.env };
afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe("prelaunch SEO switch", () => {
  it("prelaunch main host: robots disallows everything, sitemap empty, pages noindex", async () => {
    process.env.PRELAUNCH_MODE = "true";
    expect(isPrelaunch()).toBe(true);
    await expect(robots("www.foodgeniemeals.ca")).resolves.toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
    await expect(sitemap("www.foodgeniemeals.ca")).resolves.toEqual([]);
    const meta = pageMetadata({ title: "Meals", description: "d", path: "/meals" });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it("prelaunch waitlist host: indexable, own robots allow + sitemap + metadata", async () => {
    process.env.PRELAUNCH_MODE = "true";
    const r = await robots("waitlist.foodgeniemeals.ca");
    expect(r.sitemap).toBe("https://waitlist.foodgeniemeals.ca/sitemap.xml");
    expect(JSON.stringify(r.rules)).toContain('"allow":"/"');
    expect(JSON.stringify(r.rules)).toContain("/admin");
    const entries = await sitemap("waitlist.foodgeniemeals.ca");
    expect(entries.map((e) => e.url)).toEqual([
      "https://waitlist.foodgeniemeals.ca/",
    ]);
    const meta = waitlistMetadata();
    expect(meta.robots.index).toBe(true);
    expect(meta.alternates.canonical).toBe("https://waitlist.foodgeniemeals.ca/");
    expect(meta.title).toContain("Launching this spring");
  });

  it("launch: robots allows public, blocks private, sitemap lists routes", async () => {
    process.env.PRELAUNCH_MODE = "false";
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(isPrelaunch()).toBe(false);
    const r = await robots("www.foodgeniemeals.ca");
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(JSON.stringify(r.rules)).toContain("/admin");
    const entries = await sitemap("www.foodgeniemeals.ca");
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

describe("prerender regression: Next props object / non-string env", () => {
  it("sitemap/robots called with a props object do not crash", async () => {
    process.env.PRELAUNCH_MODE = "true";
    // Next.js invokes sitemap()/robots() with a props object during
    // static generation; treating it as a host string crashed with
    // "(a ?? '').trim is not a function".
    await expect(sitemap({ id: Promise.resolve("0") } as never)).resolves.toEqual([]);
    await expect(robots({} as never)).resolves.toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });

  it("boolean PRELAUNCH_MODE is coerced, not crashed on", async () => {
    (process.env as Record<string, unknown>).PRELAUNCH_MODE = true;
    expect(isPrelaunch()).toBe(true);
    await expect(sitemap({} as never)).resolves.toEqual([]);
  });
});
