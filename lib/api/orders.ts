import { http, unwrap } from "./http";

// Real backend routes (OrdersController, JWT required).
// POST /orders creates an order from the server-side cart; body is only
// { deliveryAddress?, notes? }.
export async function getMyOrders() { return unwrap(await http("/orders/my-orders")); }
export async function getOrders() { return getMyOrders(); }
export async function getAllOrdersAdmin() { return unwrap(await http("/orders")); }
export async function getOrder(id: string) { return unwrap(await http(`/orders/${id}`)); }
export async function createOrder(data: { deliveryAddress?: string; notes?: string; fulfillmentMethod?: "delivery" | "pickup" } = {}) {
  return unwrap(await http("/orders", { method: "POST", body: JSON.stringify(data) }));
}
