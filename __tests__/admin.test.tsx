/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import {
  deriveStats, extractDispatchCode, extractNotifications, formatCents,
  nextStatuses, normalizeOrder, parseAddress,
} from "@/lib/api/admin";
import AdminLayout from "@/app/(web)/admin/layout";

const mockAuthState = jest.fn();
jest.mock("@/lib/auth-state", () => ({
  getAuthState: () => mockAuthState(),
}));
jest.mock("next/navigation", () => ({
  usePathname: () => "/admin/orders",
}));

describe("nextStatuses", () => {
  it("follows the order workflow", () => {
    expect(nextStatuses("pending")).toEqual(["confirmed", "canceled"]);
    expect(nextStatuses("paid")).toEqual(["confirmed", "preparing", "canceled"]);
    expect(nextStatuses("confirmed")).toEqual(["preparing", "canceled"]);
    expect(nextStatuses("preparing")).toEqual(["packed", "canceled"]);
    expect(nextStatuses("packed")).toEqual(["picked_up", "canceled"]);
    expect(nextStatuses("picked_up")).toEqual(["dispatched"]);
    expect(nextStatuses("dispatched")).toEqual(["delivered"]);
    expect(nextStatuses("out_for_delivery")).toEqual(["delivered"]);
  });

  it("terminal and unknown statuses have no next step", () => {
    expect(nextStatuses("delivered")).toEqual([]);
    expect(nextStatuses("completed")).toEqual([]);
    expect(nextStatuses("canceled")).toEqual([]);
    expect(nextStatuses("whatever")).toEqual([]);
    expect(nextStatuses(null)).toEqual([]);
    expect(nextStatuses(undefined)).toEqual([]);
  });
});

describe("normalizeOrder dispatch details", () => {
  it("keeps packed/picked_up/dispatched stamps, vehicle, ETA and notes", () => {
    const order = normalizeOrder({
      _id: "507f1f77bcf86cd799439011", status: "dispatched",
      driverName: "Sam", driverPhone: "416-555-0100", driverVehicle: "Grey Corolla",
      packedAt: "2027-01-02T20:00:00Z", pickedUpAt: "2027-01-02T20:10:00Z",
      dispatchedAt: "2027-01-02T20:15:00Z", dispatchEta: "2027-01-02T21:00:00Z",
      dispatchNotes: "Call on arrival", assignedAt: "2027-01-02T20:15:00Z",
    });
    expect(order.driver).toMatchObject({ name: "Sam", vehicle: "Grey Corolla", assignedAt: "2027-01-02T20:15:00Z" });
    expect(order.packedAt).toBe("2027-01-02T20:00:00Z");
    expect(order.pickedUpAt).toBe("2027-01-02T20:10:00Z");
    expect(order.dispatchedAt).toBe("2027-01-02T20:15:00Z");
    expect(order.dispatchEta).toBe("2027-01-02T21:00:00Z");
    expect(order.dispatchNotes).toBe("Call on arrival");
  });
});

describe("formatCents", () => {
  it("formats cents as dollars", () => {
    expect(formatCents(0)).toBe("$0.00");
    expect(formatCents(5)).toBe("$0.05");
    expect(formatCents(1234)).toBe("$12.34");
    expect(formatCents(1234567)).toBe("$12,345.67");
    expect(formatCents(-250)).toBe("-$2.50");
  });

  it("renders missing values as an em dash", () => {
    expect(formatCents(null)).toBe("—");
    expect(formatCents(undefined)).toBe("—");
    expect(formatCents(NaN)).toBe("—");
  });
});

describe("parseAddress", () => {
  it("parses a JSON-string address", () => {
    const parsed = parseAddress(
      JSON.stringify({
        street: "123 Main St", unit: "4B", city: "Toronto",
        province: "ON", postalCode: "M5V 1A1", buzzer: "1234",
      })
    );
    expect(parsed.street).toBe("123 Main St");
    expect(parsed.city).toBe("Toronto");
    expect(parsed.lines).toEqual([
      "123 Main St, Unit 4B",
      "Toronto, ON M5V 1A1",
      "Buzzer: 1234",
    ]);
    expect(parsed.formatted).toContain("Toronto");
  });

  it("passes plain-text addresses through", () => {
    expect(parseAddress("456 Queen St W, Toronto")).toEqual({
      lines: ["456 Queen St W, Toronto"],
      formatted: "456 Queen St W, Toronto",
    });
  });

  it("accepts an already-parsed object", () => {
    const parsed = parseAddress({ street: "9 King St", city: "Hamilton", province: "ON" });
    expect(parsed.lines).toEqual(["9 King St", "Hamilton, ON"]);
  });

  it("never throws on junk", () => {
    expect(parseAddress(null).lines).toEqual([]);
    expect(parseAddress(undefined).formatted).toBe("");
    expect(parseAddress("").lines).toEqual([]);
    expect(parseAddress("{not json").lines).toEqual(["{not json"]);
    expect(parseAddress({}).lines).toEqual([]);
  });
});

describe("deriveStats (stats-endpoint fallback)", () => {
  it("counts orders/revenue and excludes canceled from revenue", () => {
    const now = new Date(2027, 0, 1, 12); // Fri Jan 1 2027, local
    const orders = [
      normalizeOrder({ _id: "1", status: "pending", totalAmount: 2000, createdAt: now.toISOString() }),
      normalizeOrder({ _id: "2", status: "delivered", totalAmount: 3000, createdAt: now.toISOString() }),
      normalizeOrder({ _id: "3", status: "canceled", totalAmount: 9999, createdAt: now.toISOString() }),
      normalizeOrder({ _id: "4", status: "delivered", totalAmount: 1000, createdAt: "2026-12-01T12:00:00" }),
    ];
    const stats = deriveStats(orders, now);
    expect(stats.totalOrders).toBe(4);
    expect(stats.pendingOrders).toBe(1);
    expect(stats.ordersToday).toBe(3);
    expect(stats.revenueTodayCents).toBe(5000);
    expect(stats.revenueTotalCents).toBe(6000);
    expect(stats.byStatus).toEqual({ pending: 1, delivered: 2, canceled: 1 });
  });
});

describe("admin layout guard", () => {
  it("blocks signed-out visitors with a login link and renders no admin content", () => {
    mockAuthState.mockReturnValue(null);
    render(
      <AdminLayout>
        <p>Secret admin content</p>
      </AdminLayout>
    );
    expect(screen.getByText("Admins only")).toBeTruthy();
    expect(screen.getByRole("link", { name: /go to admin login/i }).getAttribute("href")).toBe("/admin/login");
    expect(screen.queryByText("Secret admin content")).toBeNull();
  });

  it("blocks non-admin customers", () => {
    mockAuthState.mockReturnValue({ email: "customer@test.ca", role: "customer", sub: "1" });
    render(
      <AdminLayout>
        <p>Secret admin content</p>
      </AdminLayout>
    );
    expect(screen.getByText("Admins only")).toBeTruthy();
    expect(screen.queryByText(/customer@test\.ca/)).toBeTruthy();
    expect(screen.queryByText("Secret admin content")).toBeNull();
  });

  it("renders nav and children for admins", () => {
    mockAuthState.mockReturnValue({ email: "admin@foodgenie.ca", role: "admin", sub: "1" });
    render(
      <AdminLayout>
        <p>Secret admin content</p>
      </AdminLayout>
    );
    expect(screen.getByText("Secret admin content")).toBeTruthy();
    for (const label of ["Overview", "Orders", "Delivery", "Dispatch", "Customers", "Subscriptions", "Meals", "Settings"]) {
      expect(screen.getByRole("link", { name: new RegExp(label, "i") })).toBeTruthy();
    }
  });
});

describe("dispatch helpers", () => {
  it("extracts codes from bare text and label URLs", () => {
    expect(extractDispatchCode("5503c342")).toBe("5503C342");
    expect(extractDispatchCode("https://foodgenie.example/admin/dispatch?code=5503C342")).toBe("5503C342");
    expect(extractDispatchCode("  ab12cd34 ")).toBe("AB12CD34");
  });

  it("normalises notification status shapes, incl. skipped", () => {
    expect(extractNotifications([{ channel: "email", status: "sent" }]))
      .toEqual([{ channel: "email", status: "sent", at: undefined, to: undefined, detail: undefined }]);
    expect(extractNotifications({ email: { status: "sent" }, sms: "skipped" }))
      .toEqual([
        { channel: "email", status: "sent", at: undefined, to: undefined, detail: undefined },
        { channel: "sms", status: "skipped" },
      ]);
    expect(extractNotifications(undefined)).toEqual([]);
  });

  it("derives the short code from the order id when absent", () => {
    expect(normalizeOrder({ _id: "665f1a2b5503c342", status: "paid" }).shortCode).toBe("5503C342");
    expect(normalizeOrder({ _id: "x", shortCode: "abc123", status: "paid" }).shortCode).toBe("ABC123");
  });
});
