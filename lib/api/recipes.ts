// Legacy alias: the backend has no /recipes resource; meals carry ingredients.
export { getMeals as getRecipes, getMeal as getRecipe, createMeal as createRecipe } from "./meals";
