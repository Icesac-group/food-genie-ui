import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { DISALLOWED_PATHS, SITE_URL, WAITLIST_URL, isPrelaunch, isWaitlistHostName } from "@/lib/seo";

// Host-aware robots (approved Jan 1 2027):
// - Prelaunch + waitlist host: crawlable, own sitemap, so the
//   launching-this-spring landing can be indexed and rank.
// - Prelaunch + main host: disallow all, gated site stays out of the index.
// - Launch: main site crawlable as before.
export default async function robots(
  hostOverride?: unknown
): Promise<MetadataRoute.Robots> {
  // Next.js invokes sitemap()/robots() with a props object during
  // prerendering, not a host string: only a string override counts,
  // anything else falls back to the request host header.
  let host: string | null = typeof hostOverride === "string" ? hostOverride : null;
  if (typeof hostOverride !== "string") {
    try {
      host = (await headers()).get("host");
    } catch {
      host = null;
    }
  }
  if (isPrelaunch()) {
    if (isWaitlistHostName(host)) {
      return {
        rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
        sitemap: `${WAITLIST_URL}/sitemap.xml`,
      };
    }
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
