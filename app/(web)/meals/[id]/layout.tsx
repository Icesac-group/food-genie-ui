import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

// Meal detail pages are the dish-search landing pages (egusi soup Toronto,
// okpa Toronto...). Metadata comes from the API meal when reachable and
// falls back to a generic title; the page itself is unchanged.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (api) {
    try {
      const res = await fetch(`${api.replace(/\/$/, "")}/meals/${id}`, {
        next: { revalidate: 3600 },
      });
      if (res.ok) {
        const body = await res.json().catch(() => null);
        const meal = body?.data ?? body;
        if (meal?.name) {
          return pageMetadata({
            title: `${meal.name}, Nigerian Meal Delivery in Toronto`,
            description:
              meal.description ||
              `${meal.name} from FoodGenie, home-style Nigerian meals cooked fresh and delivered weekly in Toronto.`,
            path: `/meals/${id}`,
          });
        }
      }
    } catch {
      // fall through to generic metadata
    }
  }
  return pageMetadata({
    title: "Nigerian Meal",
    description:
      "Home-style Nigerian meals from FoodGenie, cooked fresh and delivered weekly in Toronto.",
    path: `/meals/${id}`,
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
