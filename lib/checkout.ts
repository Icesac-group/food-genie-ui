import { addToCart, clearCart } from "@/lib/api/cart";
import { createOrder } from "@/lib/api/orders";
import { payForOrder } from "@/lib/api/payments";
import type { SquarePaymentChoice } from "@/components/payments/SquarePaymentSection";
import { getAccessToken } from "@/lib/api/http";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { useMealsStore } from "@/store/mealsStore";
import { useDeliveryStore } from "@/store/deliveryStore";
import { usePaymentStore } from "@/store/paymentStore";

export interface OrderConfirmation {
  orderId: string;
  status: string;
  totalCents: number;
  fulfillmentMethod: "delivery" | "pickup";
  pickupLocation?: string;
  items: { name: string; quantity: number }[];
  placedAt: string;
}

const CONFIRMATION_KEY = "foodgenie-last-order-confirmation";

export function saveConfirmation(c: OrderConfirmation) {
  try { sessionStorage.setItem(CONFIRMATION_KEY, JSON.stringify(c)); } catch {}
}
export function loadConfirmation(): OrderConfirmation | null {
  try { const raw = sessionStorage.getItem(CONFIRMATION_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Issue #12: after a completed order, no checkout state may be restored. */
export function resetCheckoutState() {
  useSubscriptionStore.getState().resetSubscription();
  useMealsStore.getState().clearCart();
  useDeliveryStore.setState({ addresses: [], selectedAddressId: null });
  usePaymentStore.setState({ phoneNumber: "", needsCutlery: false });
}

const PENDING_KEY = "foodgenie-pending-order";
function pendingOrderId(fingerprint: string): string | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.fingerprint === fingerprint ? parsed.orderId : null;
  } catch { return null; }
}

/**
 * Place an order through the real backend: sync selected meals into the
 * server cart, POST /orders (built from that cart, server delivery fee),
 * then, for card payments, charge via Square (POST /payments/orders/:id;
 * amount is the server order total, never sent by the client).
 * Throws on payment failure so callers stay in checkout (issue #11) and
 * checkout state is NOT cleared; retrying reuses the same pending order.
 * Success clears all checkout state (issue #12).
 */
export async function placeOrder(opts: {
  items: { mealId: string; name: string; quantity: number }[];
  fulfillmentMethod: "delivery" | "pickup";
  deliveryAddress?: string;
  pickupLocation?: string;
  notes?: string;
  totalCents: number;
  /** Omit for cash. Card choice from SquarePaymentSection. */
  payment?: SquarePaymentChoice;
}): Promise<OrderConfirmation> {
  if (!getAccessToken()) throw new Error("Please log in or create an account to complete your order.");
  if (!opts.items.length) throw new Error("Your cart is empty.");
  const fingerprint = JSON.stringify(opts.items.map((i) => [i.mealId, i.quantity]).sort());
  let order: any = null;
  const existingId = opts.payment ? pendingOrderId(fingerprint) : null;
  if (existingId) {
    order = { _id: existingId, status: "pending", totalAmount: opts.totalCents };
  } else {
    await clearCart().catch(() => {});
    for (const item of opts.items) await addToCart(item.mealId, item.quantity);
    order = await createOrder({
      deliveryAddress: opts.fulfillmentMethod === "delivery" ? opts.deliveryAddress : undefined,
      fulfillmentMethod: opts.fulfillmentMethod,
      notes: [opts.fulfillmentMethod === "pickup" ? `Pickup: ${opts.pickupLocation ?? ""}` : "Delivery", opts.notes]
        .filter(Boolean).join(" | "),
    });
  }
  if (opts.payment) {
    const orderId = String(order?._id ?? order?.id ?? "");
    try {
      const result: any = await payForOrder(orderId, opts.payment);
      if (result?.status !== "COMPLETED") {
        throw new Error("Payment was not completed. Please try again.");
      }
      order = { ...order, status: "paid", totalAmount: result.amountCents ?? order.totalAmount };
      try { sessionStorage.removeItem(PENDING_KEY); } catch {}
    } catch (e) {
      try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ fingerprint, orderId })); } catch {}
      throw e;
    }
  }
  const confirmation: OrderConfirmation = {
    orderId: String(order?._id ?? order?.id ?? ""),
    status: order?.status ?? "pending",
    totalCents: typeof order?.totalAmount === "number" ? order.totalAmount : opts.totalCents,
    fulfillmentMethod: opts.fulfillmentMethod,
    pickupLocation: opts.pickupLocation,
    items: opts.items.map(({ name, quantity }) => ({ name, quantity })),
    placedAt: new Date().toISOString(),
  };
  saveConfirmation(confirmation);
  resetCheckoutState();
  return confirmation;
}
