/**
 * @jest-environment jsdom
 */
jest.mock("@/lib/api/http", () => ({
  getAccessToken: jest.fn(() => null),
  http: jest.fn(),
  unwrap: (p: any) => (p && typeof p === "object" && "data" in p ? p.data : p),
}));

import { lookupGuestOrder, createGuestOrder } from "@/lib/api/orders";
import { payForGuestOrder } from "@/lib/api/payments";
import { http } from "@/lib/api/http";

const mockHttp = http as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe("guest API endpoints", () => {
  it("lookup encodes order id and email", async () => {
    mockHttp.mockResolvedValue({ success: true, data: { _id: "ord 1", status: "paid" } });
    const result = await lookupGuestOrder("ord 1", "ada+guest@example.com");
    expect(mockHttp).toHaveBeenCalledWith("/orders/guest/ord%201?email=ada%2Bguest%40example.com");
    expect(result).toEqual({ _id: "ord 1", status: "paid" });
  });

  it("create guest order posts the contract body", async () => {
    mockHttp.mockResolvedValue({ success: true, data: { order: { _id: "o1" }, guestToken: "t" } });
    const body = {
      items: [{ mealId: "m1", quantity: 1 }],
      guest: { name: "Ada", email: "ada@example.com", phone: "+14165550123" },
      fulfillmentMethod: "delivery" as const,
      deliveryAddress: "123 Main St, Toronto, M4B 1B3",
    };
    await createGuestOrder(body);
    expect(mockHttp).toHaveBeenCalledWith("/orders/guest", {
      method: "POST", body: JSON.stringify(body),
    });
  });

  it("guest payment posts sourceId + guestToken, never an amount", async () => {
    mockHttp.mockResolvedValue({ success: true, data: { status: "COMPLETED", amountCents: 100 } });
    await payForGuestOrder("o1", { sourceId: "sq", guestToken: "t" });
    expect(mockHttp).toHaveBeenCalledWith("/payments/guest/orders/o1", {
      method: "POST", body: JSON.stringify({ sourceId: "sq", guestToken: "t" }),
    });
  });
});
