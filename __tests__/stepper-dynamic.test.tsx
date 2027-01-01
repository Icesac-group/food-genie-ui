/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import SubscriptionStepper from "@/components/PageLayout/Subscription/SubscriptionStepper";
import { useSubscriptionStore } from "@/store/subscriptionStore";

describe("dynamic checkout stepper", () => {
  beforeEach(() => useSubscriptionStore.setState({ currentStep: 1 }));

  it("guest sees 4 steps numbered 1-4", () => {
    render(<SubscriptionStepper hideRegister={false} />);
    expect(screen.getByText("Meals")).toBeTruthy();
    expect(screen.getByText("Register")).toBeTruthy();
    expect(screen.getByText("Address")).toBeTruthy();
    expect(screen.getByText("Payment")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
  });

  it("signed-in sees 3 steps, Address renumbered to 2", () => {
    useSubscriptionStore.setState({ currentStep: 3 }); // internal Address
    render(<SubscriptionStepper hideRegister />);
    expect(screen.queryByText("Register")).toBeNull();
    expect(screen.getByText("Meals")).toBeTruthy();
    expect(screen.getByText("Address")).toBeTruthy();
    expect(screen.getByText("Payment")).toBeTruthy();
    // Meals completed (check), Address shows 2, Payment shows 3
    expect(screen.queryByText("1")).toBeNull();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.queryByText("4")).toBeNull();
  });

  it("signed-in on Payment shows 3, Address completed", () => {
    useSubscriptionStore.setState({ currentStep: 4 }); // internal Payment
    render(<SubscriptionStepper hideRegister />);
    expect(screen.queryByText("Register")).toBeNull();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.queryByText("2")).toBeNull();
    expect(screen.queryByText("4")).toBeNull();
  });
});
