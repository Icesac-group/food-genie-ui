import { http, unwrap } from "./http";
import { Meal, normalizeMeal } from "../data/mealsData";

// Favourite meals + "Picked for you" suggestions + admin insights.
// Backend is being built in parallel, so every parser here is defensive:
// shapes may be bare arrays, { favourites: [...] }, { suggestions, optedOut },
// entries may be { meal, createdAt } or the meal itself, and meal refs may be
// populated objects or bare ids. Callers catch errors (incl. 404 while the
// backend ships) and fall back to empty/hidden states.

export interface FavouriteEntry {
  meal: Meal;
  createdAt?: string;
}

export interface Suggestion {
  meal: Meal;
  score?: number;
  reasons: string[];
}

export interface SuggestionsResult {
  suggestions: Suggestion[];
  optedOut: boolean;
}

export interface InsightRow {
  meal: Meal;
  count: number; // favourites count, or units ordered
  orders?: number;
}

export interface AdminInsights {
  mostFavourited: InsightRow[];
  mostOrdered: InsightRow[];
}

function asArray(data: any, ...keys: string[]): any[] {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

function mealOf(entry: any): Meal | null {
  const raw = entry?.meal ?? entry;
  if (!raw || typeof raw !== "object") return null;
  const meal = normalizeMeal(raw);
  return meal._id ? meal : null;
}

export function parseFavourites(data: any): FavouriteEntry[] {
  return asArray(data, "favourites", "favorites", "items")
    .map((entry): FavouriteEntry | null => {
      const meal = mealOf(entry);
      return meal ? { meal, createdAt: entry?.createdAt } : null;
    })
    .filter((e): e is FavouriteEntry => e !== null);
}

export function parseSuggestions(data: any): SuggestionsResult {
  const optedOut = Boolean(
    data?.optedOut ?? data?.suggestionsOptOut ?? data?.optOut ?? false
  );
  const suggestions = asArray(data, "suggestions", "items", "meals")
    .map((entry): Suggestion | null => {
      const meal = mealOf(entry);
      if (!meal) return null;
      const reasons = Array.isArray(entry?.reasons)
        ? entry.reasons.filter((r: any) => typeof r === "string" && r.trim())
        : typeof entry?.reason === "string" && entry.reason.trim()
          ? [entry.reason]
          : [];
      return {
        meal,
        score: typeof entry?.score === "number" ? entry.score : undefined,
        reasons,
      };
    })
    .filter((s): s is Suggestion => s !== null);
  return { suggestions: optedOut ? [] : suggestions, optedOut };
}

function parseInsightRows(data: any, countKeys: string[]): InsightRow[] {
  return asArray(data)
    .map((entry): InsightRow | null => {
      const meal = mealOf(entry);
      if (!meal) return null;
      const count = countKeys
        .map((k) => Number(entry?.[k]))
        .find((n) => Number.isFinite(n));
      return {
        meal,
        count: count ?? 0,
        orders:
          entry?.orders !== undefined && Number.isFinite(Number(entry.orders))
            ? Number(entry.orders)
            : undefined,
      };
    })
    .filter((r): r is InsightRow => r !== null)
    .sort((a, b) => b.count - a.count);
}

export function parseInsights(data: any): AdminInsights {
  const root = data?.insights ?? data ?? {};
  return {
    mostFavourited: parseInsightRows(
      root.mostFavourited ?? root.mostFavorited ?? root.favourites ?? [],
      ["count", "favourites", "favorites", "total"]
    ),
    mostOrdered: parseInsightRows(
      root.mostOrdered ?? root.orders ?? [],
      ["quantity", "count", "total", "units"]
    ),
  };
}

/** Human-friendly label for a machine-ish reason string from the backend. */
export function reasonLabel(reason: string): string {
  const key = reason.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const known: Record<string, string> = {
    favourite: "One of your favourites",
    favorite: "One of your favourites",
    favourited: "One of your favourites",
    one_of_your_favourites: "One of your favourites",
    weekly_special: "Weekly special",
    special: "Weekly special",
    on_special: "Weekly special",
    ordered_before: "You've ordered this before",
    previously_ordered: "You've ordered this before",
    popular: "Popular right now",
    similar_to_favourite: "Similar to your favourites",
    similar_to_favorite: "Similar to your favourites",
    new: "New on the menu",
  };
  if (known[key]) return known[key];
  // Already human copy (has spaces / capitalised sentence) passes through.
  if (/\s/.test(reason.trim())) return reason.trim();
  return reason
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function getFavourites(): Promise<FavouriteEntry[]> {
  return parseFavourites(unwrap(await http("/favourites")));
}

export async function addFavourite(mealId: string): Promise<void> {
  await http(`/favourites/${encodeURIComponent(mealId)}`, { method: "POST" });
}

export async function removeFavourite(mealId: string): Promise<void> {
  await http(`/favourites/${encodeURIComponent(mealId)}`, { method: "DELETE" });
}

export async function clearFavourites(): Promise<void> {
  await http("/favourites", { method: "DELETE" });
}

export async function getSuggestions(limit = 8): Promise<SuggestionsResult> {
  return parseSuggestions(
    unwrap(await http(`/meals/suggestions?limit=${limit}`))
  );
}

export async function setSuggestionsOptOut(
  suggestionsOptOut: boolean
): Promise<void> {
  await http("/favourites/preferences", {
    method: "PATCH",
    body: JSON.stringify({ suggestionsOptOut }),
  });
}

export async function getAdminInsights(): Promise<AdminInsights> {
  return parseInsights(unwrap(await http("/meals/admin/insights")));
}
