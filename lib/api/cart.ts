import { http, unwrap } from "./http";

// Real backend routes (CartController, JWT required).
export async function getCart() { return unwrap(await http("/cart")); }
export async function addToCart(mealId: string, quantity = 1) {
  return unwrap(await http("/cart", { method: "POST", body: JSON.stringify({ mealId, quantity }) }));
}
export async function updateCartItem(mealId: string, quantity: number) {
  return unwrap(await http(`/cart/${mealId}`, { method: "PUT", body: JSON.stringify({ quantity }) }));
}
export async function removeFromCart(mealId: string) { return unwrap(await http(`/cart/${mealId}`, { method: "DELETE" })); }
export async function clearCart() { return unwrap(await http("/cart", { method: "DELETE" })); }
