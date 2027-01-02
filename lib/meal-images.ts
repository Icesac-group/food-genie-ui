// Generated dish photography for FoodGenie (AI-generated Jan 2027, consistent
// home-style Nigerian food photography; no third-party licensing involved).
// Used as the waitlist carousel art and as the meal-card fallback whenever a
// backend meal has no uploaded https image. Replace with real dish photos
// from the kitchen when available.
export interface MealImage {
  src: string;
  alt: string;
}

const MEAL_IMAGES: { keywords: string[]; image: MealImage }[] = [
  { keywords: ["ewedu"], image: { src: "/api/meal-images/ewedu-soup.webp", alt: "Ewedu soup with amala, a FoodGenie Nigerian meal" } },
  { keywords: ["okpa"], image: { src: "/api/meal-images/okpa.webp", alt: "Okpa, steamed bambara nut pudding, a FoodGenie Nigerian meal" } },
  { keywords: ["beans and yam", "beans & yam", "yam and beans"], image: { src: "/api/meal-images/beans-and-yam.webp", alt: "Beans and yam porridge, a FoodGenie Nigerian meal" } },
  { keywords: ["bitterleaf", "bitter leaf", "onugbu"], image: { src: "/api/meal-images/bitterleaf-soup.webp", alt: "Bitterleaf soup (Ofe Onugbu) with fufu, a FoodGenie Nigerian meal" } },
  { keywords: ["jollof"], image: { src: "/api/meal-images/jollof-rice.webp", alt: "Party jollof rice with grilled chicken and plantain, a FoodGenie Nigerian meal" } },
  { keywords: ["egusi"], image: { src: "/api/meal-images/egusi-soup.webp", alt: "Egusi soup with pounded yam, a FoodGenie Nigerian meal" } },
  { keywords: ["suya"], image: { src: "/api/meal-images/suya.webp", alt: "Suya grilled spiced beef skewers with onions and tomatoes, a FoodGenie Nigerian meal" } },
  { keywords: ["pepper soup"], image: { src: "/api/meal-images/pepper-soup.webp", alt: "Goat meat pepper soup, a FoodGenie Nigerian meal" } },
  { keywords: ["efo"], image: { src: "/api/meal-images/efo-riro.webp", alt: "Efo riro vegetable stew with white rice, a FoodGenie Nigerian meal" } },
  { keywords: ["ofada", "ayamase"], image: { src: "/api/meal-images/ofada.webp", alt: "Ofada rice with ayamase sauce and boiled egg, a FoodGenie Nigerian meal" } },
  { keywords: ["moi moi", "moimoi", "moin moin"], image: { src: "/api/meal-images/moi-moi.webp", alt: "Moi moi steamed bean pudding, a FoodGenie Nigerian meal" } },
  { keywords: ["afang"], image: { src: "/api/meal-images/afang-soup.webp", alt: "Afang soup with fufu, a FoodGenie Nigerian meal" } },
];

/** Dish-specific generated image for a meal name, or null if none matches. */
export function mealImageFor(name: string): MealImage | null {
  const lower = (name || "").toLowerCase();
  for (const entry of MEAL_IMAGES) {
    if (entry.keywords.some((k) => lower.includes(k))) return entry.image;
  }
  return null;
}

/** Waitlist carousel dishes in original popup order, with their art. */
export const CAROUSEL_DISHES: { title: string; image: MealImage }[] = [
  { title: "Ewedu Soup", image: mealImageFor("Ewedu Soup")! },
  { title: "Okpa", image: mealImageFor("Okpa")! },
  { title: "Beans and Yam", image: mealImageFor("Beans and Yam")! },
  { title: "Bitterleaf Soup", image: mealImageFor("Bitterleaf Soup")! },
];

/**
 * Every dish with art, for the main-page auto-scrolling meal strip on the
 * waitlist landing: popup dishes first, then the rest of the menu, so the
 * strip shows 4-6 at a time and scrolls to reveal the hidden meals.
 */
export const ALL_MEAL_DISHES: { title: string; image: MealImage }[] = [
  ...CAROUSEL_DISHES,
  { title: "Jollof Rice", image: mealImageFor("Jollof Rice")! },
  { title: "Egusi Soup", image: mealImageFor("Egusi Soup")! },
  { title: "Suya", image: mealImageFor("Suya")! },
  { title: "Pepper Soup", image: mealImageFor("Pepper Soup")! },
  { title: "Efo Riro", image: mealImageFor("Efo Riro")! },
  { title: "Ofada Rice", image: mealImageFor("Ofada Rice")! },
  { title: "Moi Moi", image: mealImageFor("Moi Moi")! },
  { title: "Afang Soup", image: mealImageFor("Afang Soup")! },
];
