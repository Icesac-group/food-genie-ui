/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import SubscribePage from "@/app/(web)/subscribe/page";
import { useSubscriptionStore } from "@/store/subscriptionStore";

const mockCurrentUser = jest.fn();
jest.mock("@/lib/api/auth", () => ({ getCurrentUser: (...a: any[]) => mockCurrentUser(...a) }));
jest.mock("@/lib/api/http", () => ({ getAccessToken: () => localStorage.getItem("accessToken") }));
jest.mock("@/public/images/images", () => ({
  images: () => ({ FoodMenu: "/food-menu.jpg" }),
}));
jest.mock("next/image", () => () => null);
jest.mock("@/components/PageLayout/Subscription/SubscriptionStepper", () => (props: any) => (
  <div>Stepper hideRegister={String(!!props.hideRegister)}</div>
));
jest.mock("@/components/PageLayout/Subscription/MealSelectionStep", () => () => (
  <h1>Choose Your Meals</h1>
));
jest.mock("@/components/PageLayout/Subscription/RegisterStep", () => () => (
  <h1>Create Your Account</h1>
));
jest.mock("@/components/PageLayout/Subscription/AddressStep", () => () => (
  <h1>Delivery Details</h1>
));
jest.mock("@/components/PageLayout/Subscription/PaymentStep", () => () => (
  <h1>Make Your Payment</h1>
));

describe("checkout step scroll", () => {
  const scrollIntoView = jest.fn();

  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
    localStorage.clear(); mockCurrentUser.mockReset(); useSubscriptionStore.setState({ currentStep: 1 });
  });

  it("does not scroll on initial load, scrolls + focuses heading on step change", async () => {
    render(<SubscribePage />);
    expect(scrollIntoView).not.toHaveBeenCalled();

    act(() => useSubscriptionStore.setState({ currentStep: 2 }));
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Create Your Account" })).toBeTruthy()
    );

    act(() => useSubscriptionStore.setState({ currentStep: 3 }));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Delivery Details" })
    );
  });

  it("signed-in user skips Register to Address, guest sees Register", async () => {
    localStorage.setItem("accessToken", "tok");
    mockCurrentUser.mockResolvedValue({ id: "1", name: "N", email: "n@test.ca", role: "customer" });
    render(<SubscribePage />);
    act(() => useSubscriptionStore.setState({ currentStep: 2 }));
    await waitFor(() => expect(useSubscriptionStore.getState().currentStep).toBe(3));
    expect(screen.getByRole("heading", { name: "Delivery Details" })).toBeTruthy();
    expect(screen.queryByText("Create Your Account")).toBeNull();
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("signed-in token hides Register in stepper, guest shows it", async () => {
    const payload = btoa(JSON.stringify({ email: "n@test.ca", role: "customer", exp: 9999999999 }));
    localStorage.setItem("accessToken", `h.${payload}.s`);
    const { rerender } = render(<SubscribePage />);
    await waitFor(() => expect(screen.getByText("Stepper hideRegister=true")).toBeTruthy());
    localStorage.clear();
    act(() => useSubscriptionStore.setState({ currentStep: 3 }));
    await waitFor(() => expect(screen.getByText("Stepper hideRegister=false")).toBeTruthy());
  });

  it("uses instant scroll when prefers-reduced-motion", () => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
    render(<SubscribePage />);
    act(() => useSubscriptionStore.setState({ currentStep: 4 }));
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
  });
});
