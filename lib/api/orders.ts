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

// Guest checkout (no account). The backend prices the order from the meal
// ids/quantities sent here; the client never sends amounts.
// Response data is either { order, guestToken } or the order itself with a
// guestToken field - callers handle both shapes (see lib/checkout.ts).
export interface GuestDetails {
  name: string;
  email: string;
  phone: string;
}
export async function createGuestOrder(data: {
  items: { mealId: string; quantity: number }[];
  guest: GuestDetails;
  fulfillmentMethod: "delivery" | "pickup";
  deliveryAddress?: string;
  notes?: string;
}) {
  return unwrap(await http("/orders/guest", { method: "POST", body: JSON.stringify(data) }));
}

/** Guest order lookup: order id + the email used at checkout. */
export async function lookupGuestOrder(orderId: string, email: string) {
  return unwrap(await http(
    `/orders/guest/${encodeURIComponent(orderId)}?email=${encodeURIComponent(email)}`,
  ));
}
