/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import AddressStep from "@/components/PageLayout/Subscription/AddressStep";
import { useSubscriptionStore } from "@/store/subscriptionStore";

jest.mock("@/components/PageLayout/WeeklyMenu/Modal/DropoffOptionsModal", () => () => null);
// Native-select stand-in for Radix Select in jsdom
jest.mock("@/components/ui/select", () => {
  const React = require("react");
  const Ctx = React.createContext(null);
  return {
    Select: ({ value, onValueChange, children }: any) => (
      <Ctx.Provider value={{ value, onValueChange }}>
        <select aria-label="select" value={value} onChange={(e: any) => onValueChange(e.target.value)}>
          <option value="">Select</option>
          {children}
        </select>
      </Ctx.Provider>
    ),
    SelectTrigger: ({ children }: any) => <>{children}</>,
    SelectValue: ({ placeholder }: any) => <>{placeholder}</>,
    SelectContent: ({ children }: any) => <>{children}</>,
    SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
  };
});

describe("delivery address form", () => {
  beforeEach(() => {
    useSubscriptionStore.setState({
      currentStep: 3,
      fulfillmentMethod: "delivery",
      deliveryAddress: "",
    });
  });

  it("apartment shows street/city/province/postal, no building name, unit+buzzer optional", async () => {
    render(<AddressStep />);
    // Radix Select is hard to drive in jsdom; set type via store-independent path:
    // open select and click Apartment
    fireEvent.change(screen.getAllByLabelText("select")[0], { target: { value: "apartment" } });

    expect(screen.getByText("Street Address*")).toBeTruthy();
    expect(screen.getByText("City*")).toBeTruthy();
    expect(screen.getByText("Province*")).toBeTruthy();
    expect(screen.getByText("Postal Code*")).toBeTruthy();
    expect(screen.queryByText(/Building Name/)).toBeNull();
    expect(screen.getByText("Unit / Floor (optional)")).toBeTruthy();
    expect(screen.getByText("Buzzer Code (optional)")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("E.g. 123 Main St"), {
      target: { value: "123 Main St" },
    });
    fireEvent.change(screen.getByPlaceholderText("E.g. Burlington"), {
      target: { value: "Burlington" },
    });
    fireEvent.change(screen.getByPlaceholderText("E.g. L7R 1Z2"), {
      target: { value: "l7r1z2" },
    });
    fireEvent.change(screen.getAllByLabelText("select")[1], { target: { value: "ON" } });

    fireEvent.click(screen.getByText("Continue to Payment"));
    const saved = JSON.parse(useSubscriptionStore.getState().deliveryAddress);
    expect(saved).toMatchObject({
      apartmentType: "apartment",
      streetAddress: "123 Main St",
      city: "Burlington",
      province: "ON",
      postalCode: "L7R 1Z2",
    });
    expect(useSubscriptionStore.getState().currentStep).toBe(4);
  });

  it("rejects invalid postal code", async () => {
    render(<AddressStep />);
    fireEvent.change(screen.getAllByLabelText("select")[0], { target: { value: "house" } });
    fireEvent.change(screen.getByPlaceholderText("E.g. 123 Main St"), {
      target: { value: "1 King St" },
    });
    fireEvent.change(screen.getByPlaceholderText("E.g. Burlington"), {
      target: { value: "Toronto" },
    });
    fireEvent.change(screen.getByPlaceholderText("E.g. L7R 1Z2"), {
      target: { value: "12345" },
    });
    fireEvent.change(screen.getAllByLabelText("select")[1], { target: { value: "ON" } });
    fireEvent.click(screen.getByText("Continue to Payment"));
    expect(screen.getByText(/valid Canadian postal code/)).toBeTruthy();
    expect(useSubscriptionStore.getState().currentStep).toBe(3);
  });
});
