import { CAROUSEL_DISHES, mealImageFor } from "@/lib/meal-images";

describe("mealImageFor", () => {
  it("matches carousel dishes", () => {
    expect(mealImageFor("Ewedu Soup")?.src).toBe("/api/meal-images/ewedu-soup.webp");
    expect(mealImageFor("Okpa")?.src).toBe("/api/meal-images/okpa.webp");
    expect(mealImageFor("Beans and Yam")?.src).toBe("/api/meal-images/beans-and-yam.webp");
    expect(mealImageFor("Bitterleaf Soup")?.src).toBe("/api/meal-images/bitterleaf-soup.webp");
  });
  it("matches seeded meals case-insensitively", () => {
    expect(mealImageFor("Party Jollof Rice with Grilled Chicken")?.src).toContain("jollof");
    expect(mealImageFor("Egusi Soup with Pounded Yam")?.src).toContain("egusi");
    expect(mealImageFor("Goat Meat Pepper Soup")?.src).toContain("pepper-soup");
    expect(mealImageFor("Moi Moi")?.src).toContain("moi-moi");
    expect(mealImageFor("Afang Soup")?.src).toContain("afang");
  });
  it("returns null for unknown dishes and alt text is descriptive", () => {
    expect(mealImageFor("Pizza")).toBeNull();
    expect(mealImageFor("Suya")?.alt).toMatch(/suya/i);
  });
  it("carousel dishes keep popup order with art", () => {
    expect(CAROUSEL_DISHES.map((d) => d.title)).toEqual([
      "Ewedu Soup",
      "Okpa",
      "Beans and Yam",
      "Bitterleaf Soup",
    ]);
    for (const d of CAROUSEL_DISHES) expect(d.image.src).toMatch(/\.webp$/);
  });
});
