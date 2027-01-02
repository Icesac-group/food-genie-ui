import type { MetadataRoute } from "next";
import { DISALLOWED_PATHS, SITE_URL, isPrelaunch } from "@/lib/seo";

// Prelaunch (PRELAUNCH_MODE=true): nothing on the main domain is crawlable,
// matching the gating redirect to waitlist.foodgeniemeals.ca and the
// X-Robots-Tag noindex header. Launch: PRELAUNCH_MODE=false + redeploy.
export default function robots(): MetadataRoute.Robots {
  if (isPrelaunch()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
