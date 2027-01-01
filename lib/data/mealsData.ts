import { http, unwrap } from "../api/http";

// Shape used by the existing UI. Backend Meal fields: name, description,
// price (stored in cents, UI divides by 100), image, availability, category,
// ingredients, preparationTime. nutritionPerServing/instructions are not on
// the backend schema yet, so they normalise to empty arrays.
export interface Meal {
  name: string;
  price: number; // cents
  category: string;
  description: string;
  ingredients: string[];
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
    category: raw?.category ?? "Light Meals",
    ingredients: Array.isArray(raw?.ingredients) ? raw.ingredients : [],
    image: raw?.image ?? raw?.imageUrl ?? undefined,
    availability: raw?.availability !== false,
    preparationTime: raw?.preparationTime,
    nutritionPerServing: Array.isArray(raw?.nutritionPerServing) ? raw.nutritionPerServing : [],
    instructions: Array.isArray(raw?.instructions) ? raw.instructions : [],
  };
}

export async function getMeals(): Promise<Meal[]> {
  const data = unwrap<any>(await http("/meals"));
  const list = Array.isArray(data) ? data : data?.meals ?? [];
  return list.map(normalizeMeal);
}

export async function getMealById(id: string): Promise<Meal> {
  return normalizeMeal(unwrap(await http(`/meals/${id}`)));
}

/** Meals on the current weekly menu (GET /weekly-menu/current). Throws on 404
 *  (no active menu) instead of silently falling back to all meals. */
export async function getWeeklyMenuMeals(): Promise<Meal[]> {
  const menu = unwrap<any>(await http("/weekly-menu/current"));
  const list = Array.isArray(menu?.availableMeals) ? menu.availableMeals : [];
  // Backend populate currently returns bare meal IDs, so resolve strings.
  const resolved = await Promise.all(
    list.map((entry: any) => (typeof entry === "string" ? getMealById(entry) : Promise.resolve(normalizeMeal(entry))))
  );
  return resolved;
}
