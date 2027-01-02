import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, SITE_URL, isPrelaunch } from "@/lib/seo";

// Prelaunch: no sitemap entries, the gated site must not be indexed.
// Launch: public routes plus every meal detail page from the API, so dish
// searches (egusi soup Toronto, okpa Toronto...) land on real pages.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPrelaunch()) return [];

  const now = new Date();
  const routes: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  const api = process.env.NEXT_PUBLIC_API_URL;
  if (api) {
    try {
      const res = await fetch(`${api.replace(/\/$/, "")}/meals`, {
        next: { revalidate: 3600 },
      });
      if (res.ok) {
        const body = await res.json().catch(() => null);
        const meals = Array.isArray(body) ? body : body?.data;
        if (Array.isArray(meals)) {
          for (const meal of meals) {
            const id = meal?._id ?? meal?.id;
            if (id) {
              routes.push({
                url: `${SITE_URL}/meals/${id}`,
                lastModified: now,
                changeFrequency: "weekly",
                priority: 0.8,
              });
            }
          }
        }
      }
    } catch {
      // API unreachable at build/request time: static routes still ship.
    }
  }
  return routes;
}
