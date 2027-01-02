/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  buildWeeklyMenuPayload, defaultCutoff, isoWeek, mondayOf, normalizeWeeklyMenu,
  toDateInputValue, weekFieldsFor,
} from "@/lib/api/weekly-menu";
import { MealPrice, SpecialBadge } from "@/components/PageLayout/WeeklyMenu/SpecialBadge";

// ── http mock for mealsData ──────────────────────────────────────────────────
const mockHttp = jest.fn();
jest.mock("@/lib/api/http", () => ({
  http: (...args: any[]) => mockHttp(...args),
  unwrap: (payload: any) =>
    payload && typeof payload === "object" && "data" in payload ? payload.data : payload,
  getAccessToken: () => null,
}));

// ── admin API mocks for the editor page ─────────────────────────────────────
const mockListMenus = jest.fn();
const mockCreate = jest.fn();
const mockPublish = jest.fn();
const mockDelete = jest.fn();
jest.mock("@/lib/api/weekly-menu", () => {
  const actual = jest.requireActual("@/lib/api/weekly-menu");
  return {
    ...actual,
    listAdminWeeklyMenus: (...a: any[]) => mockListMenus(...a),
    createWeeklyMenu: (...a: any[]) => mockCreate(...a),
    updateWeeklyMenu: jest.fn(),
    publishWeeklyMenu: (...a: any[]) => mockPublish(...a),
    deleteWeeklyMenu: (...a: any[]) => mockDelete(...a),
  };
});
const mockListMeals = jest.fn();
jest.mock("@/lib/api/admin", () => {
  const actual = jest.requireActual("@/lib/api/admin");
  return { ...actual, listAdminMeals: (...a: any[]) => mockListMeals(...a) };
});

import { getCurrentWeeklyMenu } from "@/lib/data/mealsData";
import AdminWeeklyMenuPage from "@/app/(web)/admin/weekly-menu/page";

const jollof = { _id: "m1", name: "Jollof Rice", price: 1800, category: "Rice", description: "Smoky" };
const egusi = { _id: "m2", name: "Egusi Soup", price: 2000, category: "Soups", description: "Rich" };

describe("normalizeWeeklyMenu", () => {
  it("parses the new contract shape", () => {
    const menu = normalizeWeeklyMenu({
      _id: "w1", title: "Comfort Week", status: "draft",
      weekStartDate: "2027-01-04", weekEndDate: "2027-01-10",
      weekNumber: 1, year: 2027, cutoffDate: "2026-12-31T23:59:00.000Z",
      availableMeals: [jollof, "m2"],
      specials: [{ meal: jollof, specialPriceCents: 1299, badge: "Chef's Pick" }],
    });
    expect(menu.status).toBe("draft");
    expect(menu.title).toBe("Comfort Week");
    expect(menu.availableMealIds).toEqual(["m1", "m2"]);
    expect(menu.specials).toEqual([
      expect.objectContaining({ mealId: "m1", specialPriceCents: 1299, badge: "Chef's Pick" }),
    ]);
  });

  it("reads the old shape defensively (isActive, no specials, default badge)", () => {
    expect(normalizeWeeklyMenu({ _id: "w0", isActive: true, availableMeals: ["m1"] }).status).toBe("published");
    expect(normalizeWeeklyMenu({ _id: "w0", isActive: false }).status).toBe("draft");
    const menu = normalizeWeeklyMenu({
      _id: "w0", availableMeals: [],
      specials: [{ meal: "m1", specialPriceCents: 999 }],
    });
    expect(menu.specials[0].badge).toBe("Weekly Special");
  });
});

describe("week date helpers", () => {
  it("snaps any day to its Monday and derives Sunday/week/cutoff", () => {
    // Wed Jan 6 2027 -> Monday Jan 4, Sunday Jan 10, cutoff Thu Dec 31 23:59.
    const fields = weekFieldsFor("2027-01-06")!;
    expect(fields.weekStartDate).toBe("2027-01-04");
    expect(fields.weekEndDate).toBe("2027-01-10");
    expect(fields.weekNumber).toBe(1);
    expect(fields.year).toBe(2027);
    const cutoff = new Date(fields.cutoffDate);
    expect(cutoff.getDay()).toBe(4); // Thursday
    expect(cutoff.getHours()).toBe(23);
    expect(cutoff.getMinutes()).toBe(59);
    expect(toDateInputValue(cutoff)).toBe("2026-12-31");
  });

  it("handles Sunday and ISO year boundaries", () => {
    expect(toDateInputValue(mondayOf("2027-01-10")!)).toBe("2027-01-04"); // Sunday
    // Monday Dec 28 2026 is ISO week 53 of 2026.
    expect(isoWeek(mondayOf("2026-12-28")!)).toEqual({ weekNumber: 53, year: 2026 });
    expect(defaultCutoff(mondayOf("2027-01-04")!).getDay()).toBe(4);
  });

  it("builds a payload with derived fields and specials", () => {
    const payload = buildWeeklyMenuPayload({
      title: " Comfort Week ", weekStartDate: "2027-01-06",
      availableMealIds: ["m1", "m2"],
      specials: [{ mealId: "m1", meal: null, specialPriceCents: 1299, badge: "" }],
    });
    expect(payload).toMatchObject({
      title: "Comfort Week", status: "draft",
      weekStartDate: "2027-01-04", weekEndDate: "2027-01-10",
      weekNumber: 1, year: 2027, availableMeals: ["m1", "m2"],
      specials: [{ meal: "m1", specialPriceCents: 1299, badge: "Weekly Special" }],
    });
    expect(payload.cutoffDate).toBeTruthy();
  });
});

describe("getCurrentWeeklyMenu specials merge", () => {
  beforeEach(() => mockHttp.mockReset());

  it("applies special price/badge, keeps original, resolves bare ids", async () => {
    mockHttp.mockImplementation(async (url: string) => {
      if (url === "/weekly-menu/current") {
        return {
          data: {
            _id: "w1", title: "Comfort Week", status: "published",
            availableMeals: ["m1", egusi],
            specials: [{ meal: "m1", specialPriceCents: 1299, badge: "Weekly Special" }],
          },
        };
      }
      if (url === "/meals/m1") return { data: jollof };
      throw new Error(`unexpected ${url}`);
    });
    const { menu, meals } = await getCurrentWeeklyMenu();
    expect(menu.title).toBe("Comfort Week");
    expect(meals[0]).toMatchObject({
      name: "Jollof Rice", price: 1299, originalPrice: 1800,
      special: { specialPriceCents: 1299, badge: "Weekly Special" },
    });
    expect(meals[1]).toMatchObject({ name: "Egusi Soup", price: 2000 });
    expect(meals[1].special).toBeUndefined();
  });

  it("treats a draft on the public endpoint as no menu", async () => {
    mockHttp.mockResolvedValue({ data: { _id: "w1", status: "draft", availableMeals: [jollof] } });
    await expect(getCurrentWeeklyMenu()).rejects.toThrow(/no published/i);
  });

  it("still works with the old shape (no status/specials)", async () => {
    mockHttp.mockResolvedValue({
      data: { _id: "w0", isActive: true, availableMeals: [jollof] },
    });
    const { meals } = await getCurrentWeeklyMenu();
    expect(meals).toHaveLength(1);
    expect(meals[0].price).toBe(1800);
  });
});

describe("special badge + price rendering", () => {
  it("shows badge, special price and struck-through original", () => {
    const meal: any = {
      price: 1299, originalPrice: 1800,
      special: { specialPriceCents: 1299, badge: "Weekly Special" },
    };
    const { container } = render(
      <div><SpecialBadge meal={meal} /><MealPrice meal={meal} /></div>
    );
    expect(screen.getByText("Weekly Special")).toBeTruthy();
    expect(screen.getByText("$12.99")).toBeTruthy();
    const struck = container.querySelector("s");
    expect(struck?.textContent).toBe("$18.00");
  });

  it("renders plain price without a special", () => {
    const { container } = render(<MealPrice meal={{ price: 1800 } as any} />);
    expect(screen.getByText("$18.00")).toBeTruthy();
    expect(container.querySelector("s")).toBeNull();
  });
});

describe("admin weekly menu editor", () => {
  const draftMenu = normalizeWeeklyMenu({
    _id: "w1", title: "Comfort Week", status: "draft",
    weekStartDate: "2027-01-04", weekEndDate: "2027-01-10", weekNumber: 1, year: 2027,
    cutoffDate: new Date(2026, 11, 31, 23, 59).toISOString(),
    availableMeals: ["m1"],
    specials: [{ meal: "m1", specialPriceCents: 1299, badge: "Weekly Special" }],
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockListMenus.mockResolvedValue([draftMenu]);
    mockListMeals.mockResolvedValue([
      { _id: "m1", name: "Jollof Rice", price: 1800, category: "Rice", isAvailable: true, raw: {} },
      { _id: "m2", name: "Egusi Soup", price: 2000, category: "Soups", isAvailable: true, raw: {} },
    ]);
  });

  it("lists menus with status badge, week and cutoff; publish + delete confirm work", async () => {
    mockPublish.mockResolvedValue({ ...draftMenu, status: "published" });
    mockDelete.mockResolvedValue(undefined);
    render(<AdminWeeklyMenuPage />);
    expect(await screen.findByText("Comfort Week")).toBeTruthy();
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText(/Orders close/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));
    await waitFor(() => expect(mockPublish).toHaveBeenCalledWith("w1", true));
    expect(await screen.findByText("Published")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /delete comfort week/i }));
    expect(screen.getByText("Delete this menu?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /yes, delete/i }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith("w1"));
  });

  it("creates a draft with a special from the meal picker", async () => {
    mockCreate.mockResolvedValue(draftMenu);
    render(<AdminWeeklyMenuPage />);
    await screen.findByText("Comfort Week");
    fireEvent.click(screen.getByRole("button", { name: /new menu/i }));

    fireEvent.change(screen.getByPlaceholderText(/comfort classics/i), {
      target: { value: "New Week" },
    });
    fireEvent.click(screen.getByLabelText(/include jollof rice/i));
    fireEvent.click(screen.getByLabelText(/make jollof rice a weekly special/i));
    fireEvent.change(screen.getByLabelText(/special price for jollof rice/i), {
      target: { value: "12.99" },
    });
    // Badge defaults to Weekly Special.
    expect((screen.getByLabelText(/badge text for jollof rice/i) as HTMLInputElement).value)
      .toBe("Weekly Special");

    fireEvent.click(screen.getByRole("button", { name: /save draft/i }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const input = mockCreate.mock.calls[0][0];
    expect(input).toMatchObject({
      title: "New Week", status: "draft", availableMealIds: ["m1"],
      specials: [expect.objectContaining({ mealId: "m1", specialPriceCents: 1299, badge: "Weekly Special" })],
    });
    // Week start is a Monday; cutoff is the Thursday before at 23:59.
    expect(mondayOf(input.weekStartDate)!.getDay()).toBe(1);
    expect(new Date(input.cutoffDate).getDay()).toBe(4);
  });
});
