import { http, unwrap } from "../api/http";
import {
  WeeklyMenu,
  WeeklySpecial,
  normalizeWeeklyMenu,
} from "../api/weekly-menu";

// Shape used by the existing UI. Backend Meal fields: name, description,
// price (stored in cents, UI divides by 100), image, availability, category,
// ingredients, preparationTime. nutritionPerServing/instructions are not on
// the backend schema yet, so they normalise to empty arrays.
//
// Weekly specials: when a meal is a special on the published weekly menu,
// `price` is the effective (special) price so carts/totals charge the special,
// `originalPrice` keeps the regular price for the struck-through display, and
// `special` carries the badge/copy. Meals without a special have neither.
export interface MealSpecial {
  specialPriceCents: number;
  badge: string;
  description?: string;
  image?: string;
}

export interface Meal {
  name: string;
  price: number; // cents, effective price (special price when on special)
  originalPrice?: number; // cents, set only when a special applies
  special?: MealSpecial;
  category: string;
  description: string;
  ingredients: string[];
  allergens?: string[];
  _id: string;
  id?: string;
  image?: string;
  availability: boolean;
  preparationTime?: number;
  nutritionPerServing: string[];
  instructions: string[];
}

export function normalizeMeal(raw: any): Meal {
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    id: String(raw?._id ?? raw?.id ?? ""),
    name: raw?.name ?? "",
    description: raw?.description ?? "",
    price: typeof raw?.price === "number" ? raw.price : 0,
    category: typeof raw?.category === "string" ? raw.category : raw?.category?.name ?? "Light Meals",
    ingredients: Array.isArray(raw?.ingredients) ? raw.ingredients : [],
    // Only present when the API provides it; absent stays undefined so the UI
    // never claims a meal is allergen-free by omission.
    allergens: Array.isArray(raw?.allergens)
      ? raw.allergens.filter((a: any) => typeof a === "string" && a.trim())
      : typeof raw?.allergens === "string" && raw.allergens.trim()
        ? raw.allergens.split(",").map((a: string) => a.trim()).filter(Boolean)
        : undefined,
    image: raw?.image ?? raw?.imageUrl ?? undefined,
    availability: (raw?.availability ?? raw?.isAvailable) !== false,
    preparationTime: raw?.preparationTime,
    nutritionPerServing: Array.isArray(raw?.nutritionPerServing) ? raw.nutritionPerServing : [],
    instructions: Array.isArray(raw?.instructions) ? raw.instructions : [],
  };
}

/** Overlay a weekly special on a meal: effective price + badge/copy. */
export function applySpecial(meal: Meal, special: WeeklySpecial): Meal {
  return {
    ...meal,
    price: special.specialPriceCents,
    originalPrice: meal.price,
    description: special.description ?? meal.description,
    image: special.image ?? meal.image,
    special: {
      specialPriceCents: special.specialPriceCents,
      badge: special.badge,
      description: special.description,
      image: special.image,
    },
  };
}

export async function getMeals(): Promise<Meal[]> {
  const data = unwrap<any>(await http("/meals"));
  const list = Array.isArray(data) ? data : data?.meals ?? [];
  return list.map(normalizeMeal);
}

export async function getMealById(id: string): Promise<Meal> {
  const data = unwrap<any>(await http(`/meals/${id}`));
  return normalizeMeal(data?.meal ?? data);
}

export interface CurrentWeeklyMenu {
  menu: WeeklyMenu;
  meals: Meal[];
}

/**
 * The published weekly menu + its meals, specials merged in
 * (GET /weekly-menu/current). Public endpoints only return published menus;
 * a draft slipping through (old backend) is treated as no menu. Throws on
 * 404 (no published menu) instead of silently falling back to all meals.
 */
export async function getCurrentWeeklyMenu(): Promise<CurrentWeeklyMenu> {
  const raw = unwrap<any>(await http("/weekly-menu/current"));
  const menu = normalizeWeeklyMenu(raw?.menu ?? raw?.weeklyMenu ?? raw);
  if (menu.status !== "published") {
    throw new Error("No published weekly menu yet.");
  }

  const rawMenu = raw?.menu ?? raw?.weeklyMenu ?? raw;
  const populated = new Map<string, Meal>();
  for (const entry of Array.isArray(rawMenu?.availableMeals) ? rawMenu.availableMeals : []) {
    if (entry && typeof entry === "object") {
      const meal = normalizeMeal(entry);
      if (meal._id) populated.set(meal._id, meal);
    }
  }
  for (const special of menu.specials) {
    if (special.meal) {
      const meal = normalizeMeal(special.meal);
      if (meal._id && !populated.has(meal._id)) populated.set(meal._id, meal);
    }
  }

  // Menu order first, then any special whose meal is not in availableMeals
  // (defensive: a special should still show even if the lists drift).
  const orderedIds = [...menu.availableMealIds];
  for (const special of menu.specials) {
    if (!orderedIds.includes(special.mealId)) orderedIds.push(special.mealId);
  }

  const specialsByMeal = new Map(menu.specials.map((s) => [s.mealId, s]));
  const meals = await Promise.all(
    orderedIds.map(async (id) => {
      // Backend populate may return bare meal IDs, so resolve strings.
      const meal = populated.get(id) ?? (await getMealById(id));
      const special = specialsByMeal.get(id);
      return special ? applySpecial(meal, special) : meal;
    })
  );
  return { menu, meals: meals.filter((m) => m._id) };
}

/** Meals on the current published weekly menu, specials merged in. */
export async function getWeeklyMenuMeals(): Promise<Meal[]> {
  return (await getCurrentWeeklyMenu()).meals;
}
