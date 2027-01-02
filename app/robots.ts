import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { DISALLOWED_PATHS, SITE_URL, WAITLIST_URL, isPrelaunch, isWaitlistHostName } from "@/lib/seo";

// Host-aware robots (approved Jan 1 2027):
// - Prelaunch + waitlist host: crawlable, own sitemap, so the
//   launching-this-spring landing can be indexed and rank.
// - Prelaunch + main host: disallow all, gated site stays out of the index.
// - Launch: main site crawlable as before.
export default async function robots(
  hostOverride?: string | null
): Promise<MetadataRoute.Robots> {
  let host = hostOverride;
  if (host === undefined) {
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
