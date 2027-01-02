/**
 * @jest-environment jsdom
 */
jest.mock("@/lib/api/cart", () => ({
  addToCart: jest.fn(),
  clearCart: jest.fn(),
}));
jest.mock("@/lib/api/orders", () => ({
  createOrder: jest.fn(),
  createGuestOrder: jest.fn(),
}));
jest.mock("@/lib/api/payments", () => ({
  payForOrder: jest.fn(),
  payForGuestOrder: jest.fn(),
}));
jest.mock("@/lib/api/http", () => ({
  getAccessToken: jest.fn(),
  http: jest.fn(),
  unwrap: (p: any) => (p && typeof p === "object" && "data" in p ? p.data : p),
}));

import { placeOrder } from "@/lib/checkout";
import { addToCart, clearCart } from "@/lib/api/cart";
import { createGuestOrder, createOrder } from "@/lib/api/orders";
import { payForGuestOrder, payForOrder } from "@/lib/api/payments";
import { getAccessToken } from "@/lib/api/http";
import { normalizeMeal } from "@/lib/data/mealsData";
import { useMealsStore } from "@/store/mealsStore";

const mockToken = getAccessToken as jest.Mock;
const mockCreateGuest = createGuestOrder as jest.Mock;
const mockCreate = createOrder as jest.Mock;
const mockPayGuest = payForGuestOrder as jest.Mock;
const mockPay = payForOrder as jest.Mock;

const items = [{ mealId: "m1", name: "Jollof Rice", quantity: 2 }];
const guest = { name: "Ada Guest", email: "ada@example.com", phone: "+14165550123" };

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  mockToken.mockReturnValue(null);
  (clearCart as jest.Mock).mockResolvedValue(undefined);
  (addToCart as jest.Mock).mockResolvedValue(undefined);
  const meal: any = { _id: "m1", name: "Jollof Rice", price: 1899 };
  useMealsStore.setState({ cart: [{ meal, quantity: 2, id: "c1" }] });
});

describe("guest checkout lib", () => {
  it("creates a guest order from local cart items and pays via the guest endpoint ({order, guestToken} shape)", async () => {
    mockCreateGuest.mockResolvedValue({
      order: { _id: "ord1", status: "pending", totalAmount: 4197 },
      guestToken: "gtok-1",
    });
    mockPayGuest.mockResolvedValue({ status: "COMPLETED", amountCents: 4197 });

    const confirmation = await placeOrder({
      items,
      fulfillmentMethod: "delivery",
      deliveryAddress: "Unit 1208, 123 Main St, Toronto, M4B 1B3",
      notes: "Payment: card",
      totalCents: 4197,
      payment: { sourceId: "sq-token", verificationToken: "vtok" },
      guest,
    });

    expect(mockCreateGuest).toHaveBeenCalledWith({
      items: [{ mealId: "m1", quantity: 2 }],
      guest,
      fulfillmentMethod: "delivery",
      deliveryAddress: "Unit 1208, 123 Main St, Toronto, M4B 1B3",
      notes: "Delivery | Payment: card",
    });
    expect(mockPayGuest).toHaveBeenCalledWith("ord1", {
      sourceId: "sq-token",
      guestToken: "gtok-1",
      verificationToken: "vtok",
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockPay).not.toHaveBeenCalled();
    expect(confirmation).toMatchObject({
      orderId: "ord1", status: "paid", totalCents: 4197, guest: true, email: guest.email,
    });
    // Checkout state reset + confirmation saved (issue #12 behaviour).
    expect(useMealsStore.getState().cart).toEqual([]);
    expect(sessionStorage.getItem("foodgenie-last-order-confirmation")).toContain("ord1");
    expect(sessionStorage.getItem("foodgenie-pending-order")).toBeNull();
  });

  it("handles the flat {_id, totalAmount, guestToken} shape and allows guest cash", async () => {
    mockCreateGuest.mockResolvedValue({ _id: "ord2", status: "pending", totalAmount: 3798, guestToken: "gtok-2" });

    const confirmation = await placeOrder({
      items, fulfillmentMethod: "pickup", totalCents: 3798, guest,
    });

    expect(mockPayGuest).not.toHaveBeenCalled();
    expect(confirmation).toMatchObject({ orderId: "ord2", status: "pending", totalCents: 3798, guest: true });
  });

  it("reuses the pending guest order (with guestToken) when payment fails then retries", async () => {
    mockCreateGuest.mockResolvedValue({
      order: { _id: "ord3", status: "pending", totalAmount: 4197 },
      guestToken: "gtok-3",
    });
    mockPayGuest.mockRejectedValueOnce(new Error("Card declined"));

    await expect(placeOrder({
      items, fulfillmentMethod: "delivery", deliveryAddress: "123 Main St, Toronto, M4B 1B3",
      totalCents: 4197, payment: { sourceId: "bad" }, guest,
    })).rejects.toThrow("Card declined");
    // State kept for retry, pending order + token stored.
    expect(useMealsStore.getState().cart).toHaveLength(1);
    expect(JSON.parse(sessionStorage.getItem("foodgenie-pending-order")!)).toMatchObject({
      orderId: "ord3", guest: true, guestToken: "gtok-3",
    });

    mockPayGuest.mockResolvedValue({ status: "COMPLETED", amountCents: 4197 });
    const confirmation = await placeOrder({
      items, fulfillmentMethod: "delivery", deliveryAddress: "123 Main St, Toronto, M4B 1B3",
      totalCents: 4197, payment: { sourceId: "good" }, guest,
    });
    expect(mockCreateGuest).toHaveBeenCalledTimes(1);
    expect(mockPayGuest).toHaveBeenLastCalledWith("ord3", expect.objectContaining({ guestToken: "gtok-3" }));
    expect(confirmation.status).toBe("paid");
    expect(sessionStorage.getItem("foodgenie-pending-order")).toBeNull();
  });

  it("does not reuse another guest's pending order", async () => {
    sessionStorage.setItem("foodgenie-pending-order", JSON.stringify({
      fingerprint: `${JSON.stringify([["m1", 2]])}|guest:someone-else@example.com`,
      orderId: "ord-other", guest: true, guestToken: "gtok-other",
    }));
    mockCreateGuest.mockResolvedValue({ order: { _id: "ord4", totalAmount: 4197 }, guestToken: "gtok-4" });
    mockPayGuest.mockResolvedValue({ status: "COMPLETED", amountCents: 4197 });

    const confirmation = await placeOrder({
      items, fulfillmentMethod: "pickup", totalCents: 4197,
      payment: { sourceId: "sq" }, guest,
    });
    expect(mockCreateGuest).toHaveBeenCalledTimes(1);
    expect(confirmation.orderId).toBe("ord4");
  });

  it("signed out without guest details cannot order", async () => {
    await expect(placeOrder({ items, fulfillmentMethod: "pickup", totalCents: 3798 }))
      .rejects.toThrow(/continue as guest/);
    expect(mockCreateGuest).not.toHaveBeenCalled();
  });

  it("guest cannot pay with a saved card", async () => {
    await expect(placeOrder({
      items, fulfillmentMethod: "pickup", totalCents: 3798,
      payment: { savedCardId: "card1" }, guest,
    })).rejects.toThrow(/enter your card/);
    expect(mockCreateGuest).not.toHaveBeenCalled();
  });

  it("guest delivery without an address is rejected before creating an order", async () => {
    await expect(placeOrder({ items, fulfillmentMethod: "delivery", totalCents: 4197, guest }))
      .rejects.toThrow(/delivery address/);
    expect(mockCreateGuest).not.toHaveBeenCalled();
  });

  it("signed-in path is unchanged even if guest details are supplied", async () => {
    mockToken.mockReturnValue("jwt");
    mockCreate.mockResolvedValue({ _id: "ord5", status: "pending", totalAmount: 4197 });
    mockPay.mockResolvedValue({ status: "COMPLETED", amountCents: 4197 });

    const confirmation = await placeOrder({
      items, fulfillmentMethod: "delivery", deliveryAddress: "{}",
      totalCents: 4197, payment: { savedCardId: "card1" }, guest,
    });

    expect(clearCart).toHaveBeenCalled();
    expect(addToCart).toHaveBeenCalledWith("m1", 2);
    expect(mockCreate).toHaveBeenCalled();
    expect(mockPay).toHaveBeenCalledWith("ord5", { savedCardId: "card1" });
    expect(mockCreateGuest).not.toHaveBeenCalled();
    expect(mockPayGuest).not.toHaveBeenCalled();
    expect(confirmation.guest).toBeUndefined();
  });
});

describe("meal allergens normalisation", () => {
  it("keeps allergens when the API provides them, undefined when absent", () => {
    expect(normalizeMeal({ _id: "m1", name: "Egusi", price: 100, allergens: ["Peanut", "Shellfish"] }).allergens)
      .toEqual(["Peanut", "Shellfish"]);
    expect(normalizeMeal({ _id: "m1", name: "Egusi", price: 100, allergens: "Peanut, Egg" }).allergens)
      .toEqual(["Peanut", "Egg"]);
    expect(normalizeMeal({ _id: "m1", name: "Egusi", price: 100 }).allergens).toBeUndefined();
  });
});
