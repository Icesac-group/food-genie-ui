/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  cutoffForWeek, formatCountdown, needsPaymentAttention, nextSelectableWeekStart,
  normalizeAdminPrep, normalizeMyWeek, normalizePlan, normalizeSubscription, splitCounts,
} from "@/lib/api/subscriptions";
import { deriveAssignments } from "@/components/PageLayout/Subscription/SubscriptionAccount";

const mockAuth = jest.fn();
const mockPlans = jest.fn();
const mockMe = jest.fn();
const mockWeek = jest.fn();
const mockSaveSelection = jest.fn();
const mockAction = jest.fn();
const mockSwap = jest.fn();
const mockPrep = jest.fn();
const mockRunCycle = jest.fn();

jest.mock("@/lib/auth-state", () => ({ getAuthState: () => mockAuth() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/api/payments", () => ({ listSavedCards: jest.fn(async () => []) }));
jest.mock("@/lib/data/mealsData", () => ({
  getCurrentWeeklyMenu: jest.fn(async () => { throw new Error("no menu"); }),
}));
jest.mock("@/lib/api/subscriptions", () => {
  const actual = jest.requireActual("@/lib/api/subscriptions");
  return {
    ...actual,
    getSubscriptionPlans: (...a: any[]) => mockPlans(...a),
    getMySubscription: (...a: any[]) => mockMe(...a),
    getMyWeek: (...a: any[]) => mockWeek(...a),
    saveWeekSelection: (...a: any[]) => mockSaveSelection(...a),
    subscriptionAction: (...a: any[]) => mockAction(...a),
    swapWeekItem: (...a: any[]) => mockSwap(...a),
    getAdminPrep: (...a: any[]) => mockPrep(...a),
    runWeeklyCycle: (...a: any[]) => mockRunCycle(...a),
  };
});

// Imported after mocks so the components pick them up.
import SubscriptionAccount from "@/components/PageLayout/Subscription/SubscriptionAccount";
import AdminPrepPage from "@/app/(web)/admin/prep/page";

const WEEK = "2027-01-11"; // Monday
const meals = [
  { mealId: "m1", name: "Jollof Rice", priceCents: 1499 },
  { mealId: "m2", name: "Egusi Soup", priceCents: 1699 },
  { mealId: "m3", name: "Suya Chicken", priceCents: 1599 },
];
const activeSub = {
  id: "sub1", status: "active", mealsPerWeek: 3, deliveryPreference: "split" as const,
  paymentStatus: "paid",
  savedCard: { brand: "Visa", last4: "4242", expMonth: 8, expYear: 2028 },
  skippedWeekStarts: [], dunning: null, raw: {},
};

function setupCustomer(overrides: any = {}) {
  mockAuth.mockReturnValue({ email: "ada@example.ca", role: "customer", sub: "u1" });
  mockPlans.mockResolvedValue({
    plans: [3, 5, 8].map((n) => ({ mealsPerWeek: n, name: `${n} meals / week`, priceCents: n * 1400, perMealCents: 1400, raw: null })),
    fromFallback: false,
  });
  mockMe.mockResolvedValue({ subscription: { ...activeSub, ...overrides.sub }, unavailable: false });
  mockWeek.mockResolvedValue({
    week: {
      weekStart: WEEK, cutoffAt: new Date(Date.now() + 3 * 86400000).toISOString(),
      locked: false, skipped: false, autoRepeated: true, meals,
      selection: overrides.selection ?? [{ mealId: "m1", quantity: 2 }],
      assignments: overrides.assignments ?? [
        { day: "monday", items: [{ mealId: "m1", quantity: 2, name: "Jollof Rice" }] },
        { day: "thursday", items: [{ mealId: "m2", quantity: 1, name: "Egusi Soup" }] },
      ],
      raw: {},
    },
    unavailable: false,
  });
}

describe("subscription helpers", () => {
  it("splits plans Mon/Thu with Monday getting the extra", () => {
    expect(splitCounts(3, "split")).toEqual({ monday: 2, thursday: 1 });
    expect(splitCounts(5, "split")).toEqual({ monday: 3, thursday: 2 });
    expect(splitCounts(8, "monday")).toEqual({ monday: 8, thursday: 0 });
    expect(splitCounts(8, "thursday")).toEqual({ monday: 0, thursday: 8 });
  });

  it("cutoff is Thursday 23:59 before the delivery week", () => {
    const cutoff = cutoffForWeek(WEEK);
    expect(cutoff.getDay()).toBe(4); // Thursday
    expect(cutoff.getHours()).toBe(23);
    expect(cutoff.getDate()).toBe(7); // Thu Jan 7 before Mon Jan 11
  });

  it("next selectable week skips weeks whose cutoff passed", () => {
    // Fri Jan 1 2027: Mon Jan 4's cutoff (Thu Dec 31) has passed -> Jan 11.
    expect(nextSelectableWeekStart(new Date(2027, 0, 1, 12))).toBe("2027-01-11");
    // Tue Dec 29 2026: Mon Jan 4 cutoff Thu Dec 31 still ahead.
    expect(nextSelectableWeekStart(new Date(2026, 11, 29, 12))).toBe("2027-01-04");
  });

  it("formats countdowns and rejects sub-minimum plans", () => {
    expect(formatCountdown(2 * 86400000 + 3 * 3600000)).toBe("2d 3h left");
    expect(formatCountdown(-1)).toBe("closed");
    expect(normalizePlan({ mealsPerWeek: 2 })).toBeNull();
    expect(normalizePlan({ mealsPerWeek: 5, priceCents: 7000 })?.perMealCents).toBe(1400);
  });

  it("normalizes subscription + dunning and flags payment attention", () => {
    const sub = normalizeSubscription({
      _id: "s1", status: "past_due", mealsPerWeek: 5, deliveryPreference: "all_monday",
      paymentStatus: "failed", savedCard: { brand: "Visa", last4: "4242" },
      dunning: { attempts: 2 },
    });
    expect(sub?.deliveryPreference).toBe("monday");
    expect(needsPaymentAttention(sub)).toBe(true);
    expect(needsPaymentAttention(normalizeSubscription({ _id: "s2", mealsPerWeek: 3, paymentStatus: "paid" }))).toBe(false);
  });

  it("normalizes a week with populated meals, selection and assignments", () => {
    const week = normalizeMyWeek({
      weekStart: WEEK, autoRepeated: true,
      menu: [{ meal: { _id: "m1", name: "Jollof Rice", price: 1499 }, badge: "Weekly Special" }],
      selection: [{ mealId: "m1", quantity: 2 }],
      assignments: [{ deliveryDay: "thursday", items: [{ mealId: "m1", quantity: 1 }] }],
    }, WEEK);
    expect(week.meals[0]).toMatchObject({ mealId: "m1", name: "Jollof Rice", badge: "Weekly Special" });
    expect(week.autoRepeated).toBe(true);
    expect(week.assignments[0].day).toBe("thursday");
  });

  it("derives preview assignments from preference", () => {
    const days = deriveAssignments(
      [{ mealId: "m1", quantity: 3 }, { mealId: "m2", quantity: 2 }], meals as any, "split", WEEK);
    expect(days[0].items.reduce((s, i) => s + i.quantity, 0)).toBe(3);
    expect(days[1].items.reduce((s, i) => s + i.quantity, 0)).toBe(2);
  });

  it("groups prep by day + dish with allocations and capacity", () => {
    const prep = normalizeAdminPrep({
      weekStart: WEEK, capacity: { monday: 40, thursday: 10 },
      days: [
        { day: "monday", dishes: [
          { meal: { _id: "m1", name: "Jollof Rice" }, quantity: 12,
            allocations: [{ customer: { name: "Ada", email: "ada@example.ca" }, quantity: 2 }] },
          { mealId: "m2", name: "Egusi Soup", quantity: 5, customers: [] },
        ]},
        { day: "thursday", dishes: [{ mealId: "m1", name: "Jollof Rice", quantity: 9 }] },
      ],
    }, WEEK);
    expect(prep.days[0].totalMeals).toBe(17);
    expect(prep.days[0].capacity).toBe(40);
    expect(prep.days[0].dishes[0].allocations[0].customerName).toBe("Ada");
    expect(prep.totalMeals).toBe(26);
  });
});

describe("customer subscription UI", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows tiers, split default, saved card, auto-repeat and assigned days", async () => {
    setupCustomer();
    render(<SubscriptionAccount />);
    expect(await screen.findByText(/Visa •••• 4242/)).toBeInTheDocument();
    expect(screen.getByText(/auto-repeated last week's meals/i)).toBeInTheDocument();
    expect(screen.getByText(/Your delivery days/i)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Split Mon \+ Thu/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Cutoff Thu 11:59pm/i)).toBeInTheDocument();
  });

  it("selection total must equal the plan before saving", async () => {
    setupCustomer(); // 2 of 3 selected
    mockSaveSelection.mockResolvedValue(null);
    render(<SubscriptionAccount />);
    const save = await screen.findByRole("button", { name: /Save this week's meals/i });
    expect(save).toBeDisabled();
    expect(screen.getByText(/pick 1 more/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Add one Egusi Soup/i }));
    expect(screen.getByText(/full plan/i)).toBeInTheDocument();
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(mockSaveSelection).toHaveBeenCalledWith(WEEK, [
      { mealId: "m1", quantity: 2 }, { mealId: "m2", quantity: 1 },
    ]));
  });

  it("swap moves a meal to the other delivery day", async () => {
    setupCustomer({ selection: [{ mealId: "m1", quantity: 2 }, { mealId: "m2", quantity: 1 }] });
    mockSwap.mockResolvedValue(null);
    render(<SubscriptionAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /Move Jollof Rice to Thursday/i }));
    await waitFor(() => expect(mockSwap).toHaveBeenCalledWith({
      weekStart: WEEK, mealId: "m1", fromDay: "monday", toDay: "thursday", quantity: 2,
    }));
  });

  it("cancel asks for confirmation first", async () => {
    setupCustomer();
    mockAction.mockResolvedValue({ ...activeSub, status: "cancelled" });
    render(<SubscriptionAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /^Cancel subscription$/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mockAction).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Cancel subscription$/i }));
    await waitFor(() => expect(mockAction).toHaveBeenCalledWith("sub1", "cancel", undefined));
  });

  it("locked week disables steppers and swaps", async () => {
    setupCustomer();
    mockWeek.mockResolvedValue({
      week: {
        weekStart: WEEK, cutoffAt: new Date(Date.now() - 3600000).toISOString(),
        locked: true, skipped: false, autoRepeated: false, meals,
        selection: [{ mealId: "m1", quantity: 3 }],
        assignments: [{ day: "monday", items: [{ mealId: "m1", quantity: 3, name: "Jollof Rice" }] }],
        raw: {},
      },
      unavailable: false,
    });
    render(<SubscriptionAccount />);
    expect(await screen.findByText(/selection locked/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add one Egusi Soup/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Move Jollof Rice to Thursday/i })).toBeDisabled();
  });
});

describe("admin prep UI", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders day/dish quantities, capacity and allocations; run cycle confirms", async () => {
    mockPrep.mockResolvedValue({
      prep: normalizeAdminPrep({
        weekStart: WEEK, capacity: { monday: 40, thursday: 10 },
        days: [
          { day: "monday", dishes: [
            { meal: { _id: "m1", name: "Jollof Rice" }, quantity: 12,
              allocations: [{ customer: { name: "Ada Lovelace", email: "ada@example.ca" }, quantity: 2 }] },
          ]},
          { day: "thursday", dishes: [{ mealId: "m2", name: "Egusi Soup", quantity: 12 }] },
        ],
      }, WEEK),
      unavailable: false,
    });
    mockRunCycle.mockResolvedValue({ message: "Charged: 4", raw: {} });
    render(<AdminPrepPage />);
    expect(await screen.findByText("Jollof Rice")).toBeInTheDocument();
    expect(screen.getByText(/\/ 40 capacity/)).toBeInTheDocument();
    expect(screen.getByText(/over capacity/i)).toBeInTheDocument(); // Thu 12/10
    fireEvent.click(screen.getByRole("button", { name: /1 customer/i }));
    expect(screen.getByText(/Ada Lovelace/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Run weekly cycle$/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mockRunCycle).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Run weekly cycle$/i }));
    await waitFor(() => expect(mockRunCycle).toHaveBeenCalled());
    expect(await screen.findByText(/Weekly cycle done/i)).toBeInTheDocument();
  });

  it("degrades gracefully when the prep endpoint is missing", async () => {
    mockPrep.mockResolvedValue({ prep: null, unavailable: true });
    render(<AdminPrepPage />);
    expect(await screen.findByText(/isn't available on the backend yet/i)).toBeInTheDocument();
  });
});
