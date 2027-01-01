import { http, unwrap } from "./http";

// Real backend routes (NestJS MealsController / WeeklyMenuController).
export async function getMeals() { return unwrap(await http("/meals")); }
export async function getMeal(id: string) { return unwrap(await http(`/meals/${id}`)); }
export async function getFeaturedMeals() { return unwrap(await http("/meals/featured")); }
export async function searchMeals(q: string) { return unwrap(await http(`/meals/search?q=${encodeURIComponent(q)}`)); }
export async function getMealsByCategory(category: string) {
  return unwrap(await http(`/meals/category/${encodeURIComponent(category)}`));
}
export async function createMeal(data: any) { return unwrap(await http("/meals", { method: "POST", body: JSON.stringify(data) })); }
export async function updateMeal(id: string, data: any) { return unwrap(await http(`/meals/${id}`, { method: "PATCH", body: JSON.stringify(data) })); }
export async function deleteMeal(id: string) { return unwrap(await http(`/meals/${id}`, { method: "DELETE" })); }
export async function getCurrentWeeklyMenu() { return unwrap(await http("/weekly-menu/current")); }
export async function getWeeklyMenus() { return unwrap(await http("/weekly-menu")); }
