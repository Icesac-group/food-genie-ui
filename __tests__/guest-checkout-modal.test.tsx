/**
 * @jest-environment jsdom
 */
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

import React from "react";
import { render, screen } from "@testing-library/react";
import CheckoutModal from "@/components/PageLayout/Checkout/CheckoutModal";
import MealAllergens from "@/components/PageLayout/Meals/MealAllergens";
import { useMealsStore } from "@/store/mealsStore";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  const meal: any = {
    _id: "m1", name: "Jollof Rice", price: 1899, category: "Rice",
    description: "", ingredients: ["Rice", "Tomato"], allergens: ["Egg"],
    availability: true, nutritionPerServing: [], instructions: [],
  };
  useMealsStore.setState({
    cart: [{ meal, quantity: 1, id: "c1" }],
    fulfillmentMethod: "delivery",
  });
});

describe("CheckoutModal guest state", () => {
  it("signed out shows the guest form with login/signup links and no account gate", async () => {
    render(<CheckoutModal open onOpenChange={() => {}} />);
    expect(await screen.findByText(/Continue as guest - no account needed/)).toBeTruthy();
    expect(screen.getByLabelText(/Full name/)).toBeTruthy();
    expect(screen.getByLabelText(/^Email/)).toBeTruthy();
    expect(screen.getByLabelText(/Street address/)).toBeTruthy();
    expect(screen.getByLabelText(/Unit \(optional\)/)).toBeTruthy();
    expect(screen.getByLabelText(/City/)).toBeTruthy();
    expect(screen.getByLabelText(/Postal code/)).toBeTruthy();
    expect(screen.getByText("Log in").closest("a")?.getAttribute("href")).toBe("/login");
    expect(screen.getByText("create an account").closest("a")?.getAttribute("href")).toBe("/signup");
    expect(screen.getByText(/your cart stays saved/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Place guest order/ })).toBeTruthy();
  });

  it("signed in does not show the guest form", async () => {
    localStorage.setItem("accessToken", "jwt");
    render(<CheckoutModal open onOpenChange={() => {}} />);
    expect(await screen.findByRole("button", { name: /Pay To Order/ })).toBeTruthy();
    expect(screen.queryByText(/Continue as guest/)).toBeNull();
  });
});

describe("MealAllergens", () => {
  it("shows ingredients, allergens and the cross-contact note", () => {
    render(<MealAllergens allergens={["Peanut"]} ingredients={["Rice"]} />);
    expect(screen.getByText("Ingredients")).toBeTruthy();
    expect(screen.getByText("Allergens")).toBeTruthy();
    expect(screen.getByText("Peanut")).toBeTruthy();
    expect(screen.getByText(/cross-contact is possible/)).toBeTruthy();
  });

  it("compact card line only when allergens are provided", () => {
    const { rerender, container } = render(<MealAllergens allergens={["Egg", "Milk"]} compact />);
    expect(screen.getByText(/Contains: Egg, Milk/)).toBeTruthy();
    rerender(<MealAllergens compact />);
    expect(container.textContent).toBe("");
  });
});
