import { getMeals } from "./meals";

// The backend has no /categories resource; category is a string field on Meal
// (GET /meals/category/:category filters by it). Derive the list from meals.
export async function getCategories(): Promise<string[]> {
  const meals: any[] = await getMeals();
  return Array.from(new Set(meals.map((m) => m.category).filter(Boolean))).sort();
}

export async function createCategory(_data: any): Promise<never> {
  throw new Error("No category endpoint on the backend: set `category` on a meal instead (POST/PATCH /meals).");
}
