import { addToCart, clearCart } from "@/lib/api/cart";
import { createGuestOrder, createOrder, type GuestDetails } from "@/lib/api/orders";
import { payForGuestOrder, payForOrder } from "@/lib/api/payments";
import type { SquarePaymentChoice } from "@/components/payments/SquarePaymentSection";
import { getAccessToken } from "@/lib/api/http";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { useMealsStore } from "@/store/mealsStore";
import { useDeliveryStore } from "@/store/deliveryStore";
import { usePaymentStore } from "@/store/paymentStore";

export type { GuestDetails };

export interface OrderConfirmation {
  orderId: string;
  status: string;
  totalCents: number;
  fulfillmentMethod: "delivery" | "pickup";
  pickupLocation?: string;
  items: { name: string; quantity: number }[];
  placedAt: string;
  /** True when placed without an account; email is the lookup key. */
  guest?: boolean;
  email?: string;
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
interface PendingOrder {
  fingerprint: string;
  orderId: string;
  guest?: boolean;
  guestToken?: string;
}
function readPending(fingerprint: string, guest: boolean): PendingOrder | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingOrder;
    // A pending guest order is never reused for a signed-in checkout (or the
    // other way round): the payment endpoints and authorisation differ.
    if (parsed.fingerprint !== fingerprint || !!parsed.guest !== guest) return null;
    return parsed.orderId ? parsed : null;
  } catch { return null; }
}
function savePending(p: PendingOrder) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch {}
}
function clearPending() {
  try { sessionStorage.removeItem(PENDING_KEY); } catch {}
}

export interface PlaceOrderOpts {
  items: { mealId: string; name: string; quantity: number }[];
  fulfillmentMethod: "delivery" | "pickup";
  deliveryAddress?: string;
  pickupLocation?: string;
  notes?: string;
  totalCents: number;
  /** Omit for cash. Card choice from SquarePaymentSection. */
  payment?: SquarePaymentChoice;
  /** Required when signed out: guest checkout details (no account). */
  guest?: GuestDetails;
}

function orderNotes(opts: PlaceOrderOpts): string {
  return [opts.fulfillmentMethod === "pickup" ? `Pickup: ${opts.pickupLocation ?? ""}` : "Delivery", opts.notes]
    .filter(Boolean).join(" | ");
}

function toConfirmation(
  order: any,
  opts: PlaceOrderOpts,
  extra: Partial<OrderConfirmation> = {},
): OrderConfirmation {
  return {
    orderId: String(order?._id ?? order?.id ?? ""),
    status: order?.status ?? "pending",
    totalCents: typeof order?.totalAmount === "number" ? order.totalAmount : opts.totalCents,
    fulfillmentMethod: opts.fulfillmentMethod,
    pickupLocation: opts.pickupLocation,
    items: opts.items.map(({ name, quantity }) => ({ name, quantity })),
    placedAt: new Date().toISOString(),
    ...extra,
  };
}

/**
 * Guest path (signed out): POST /orders/guest with the local cart items and
 * guest details, then for card payments POST /payments/guest/orders/:id with
 * the guestToken returned at creation. Cash works the same as signed in
 * (order left pending). Payment failure keeps checkout state and stores the
 * pending order id + guestToken in sessionStorage so a retry reuses the same
 * order instead of creating a duplicate.
 */
async function placeGuestOrder(opts: PlaceOrderOpts, fingerprint: string): Promise<OrderConfirmation> {
  const guest = opts.guest!;
  if (!guest.name?.trim() || !guest.email?.trim() || !guest.phone?.trim()) {
    throw new Error("Please add your name, email and phone number to continue as guest.");
  }
  if (opts.fulfillmentMethod === "delivery" && !opts.deliveryAddress?.trim()) {
    throw new Error("Please add a delivery address.");
  }
  if (opts.payment && !opts.payment.sourceId) {
    // Saved cards belong to accounts; guests always enter a new card.
    throw new Error("Please enter your card details to pay as guest.");
  }

  let order: any = null;
  let guestToken: string | undefined;
  const pending = opts.payment ? readPending(fingerprint, true) : null;
  if (pending) {
    order = { _id: pending.orderId, status: "pending", totalAmount: opts.totalCents };
    guestToken = pending.guestToken;
  } else {
    const data: any = await createGuestOrder({
      items: opts.items.map((i) => ({ mealId: i.mealId, quantity: i.quantity })),
      guest: { name: guest.name.trim(), email: guest.email.trim(), phone: guest.phone.trim() },
      fulfillmentMethod: opts.fulfillmentMethod,
      deliveryAddress: opts.fulfillmentMethod === "delivery" ? opts.deliveryAddress : undefined,
      notes: orderNotes(opts),
    });
    // Defensive: data is { order, guestToken } or the order itself carrying
    // _id/totalAmount/guestToken.
    order = data?.order ?? data;
    guestToken = data?.guestToken ?? order?.guestToken;
  }

  if (opts.payment) {
    const orderId = String(order?._id ?? order?.id ?? "");
    if (!orderId || !guestToken) {
      throw new Error("Your order was created but payment could not start. Please try again or contact us with your order details.");
    }
    try {
      const result: any = await payForGuestOrder(orderId, {
        sourceId: opts.payment.sourceId!,
        guestToken,
        verificationToken: opts.payment.verificationToken,
      });
      if (result?.status !== "COMPLETED") {
        throw new Error("Payment was not completed. Please try again.");
      }
      order = { ...order, status: "paid", totalAmount: result.amountCents ?? order.totalAmount };
      clearPending();
    } catch (e) {
      savePending({ fingerprint, orderId, guest: true, guestToken });
      throw e;
    }
  }

  const confirmation = toConfirmation(order, opts, { guest: true, email: guest.email.trim() });
  saveConfirmation(confirmation);
  resetCheckoutState();
  return confirmation;
}

/**
 * Place an order through the real backend.
 * Signed in: sync selected meals into the server cart, POST /orders (built
 * from that cart, server delivery fee), then, for card payments, charge via
 * Square (POST /payments/orders/:id; amount is the server order total, never
 * sent by the client).
 * Signed out with guest details: guest path above, no account needed.
 * Throws on payment failure so callers stay in checkout (issue #11) and
 * checkout state is NOT cleared; retrying reuses the same pending order.
 * Success clears all checkout state (issue #12).
 */
export async function placeOrder(opts: PlaceOrderOpts): Promise<OrderConfirmation> {
  if (!opts.items.length) throw new Error("Your cart is empty.");
  const itemsFingerprint = JSON.stringify(opts.items.map((i) => [i.mealId, i.quantity]).sort());

  if (!getAccessToken()) {
    if (!opts.guest) {
      throw new Error("Please add your details to continue as guest, or log in to complete your order.");
    }
    // Scope the pending-order fingerprint to this guest so a different guest
    // on the same browser never reuses someone else's pending order.
    const fingerprint = `${itemsFingerprint}|guest:${opts.guest.email.trim().toLowerCase()}`;
    return placeGuestOrder(opts, fingerprint);
  }

  const fingerprint = itemsFingerprint;
  let order: any = null;
  const pending = opts.payment ? readPending(fingerprint, false) : null;
  if (pending) {
    order = { _id: pending.orderId, status: "pending", totalAmount: opts.totalCents };
  } else {
    await clearCart().catch(() => {});
    for (const item of opts.items) await addToCart(item.mealId, item.quantity);
    order = await createOrder({
      deliveryAddress: opts.fulfillmentMethod === "delivery" ? opts.deliveryAddress : undefined,
      fulfillmentMethod: opts.fulfillmentMethod,
      notes: orderNotes(opts),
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
      clearPending();
    } catch (e) {
      savePending({ fingerprint, orderId });
      throw e;
    }
  }
  const confirmation = toConfirmation(order, opts);
  saveConfirmation(confirmation);
  resetCheckoutState();
  return confirmation;
}
