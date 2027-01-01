// Legacy alias: the backend has no /products resource; meals are the products.
export { getMeals as getProducts, getMeal as getProduct, createMeal as createProduct, updateMeal as updateProduct, deleteMeal as deleteProduct } from "./meals";
