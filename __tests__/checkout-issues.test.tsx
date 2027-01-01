/**
 * @jest-environment jsdom
 */
import { isValidCanadianPhone, toCanadianE164 } from "@/components/ui/phone-input";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { useMealsStore } from "@/store/mealsStore";
import { resetCheckoutState } from "@/lib/checkout";

describe("issue #10 Canada phone", () => {
  it("accepts Canadian numbers, rejects short/other", () => {
    expect(isValidCanadianPhone("4165550123")).toBe(true);
    expect(isValidCanadianPhone("1 416 555 0123")).toBe(true);
    expect(isValidCanadianPhone("08034974947")).toBe(false);
    expect(isValidCanadianPhone("12345")).toBe(false);
    expect(toCanadianE164("416 555 0123")).toBe("+14165550123");
  });
});

describe("issue #12 reset after completed order", () => {
  it("clears selections, step, address and cart", () => {
    const meal: any = { _id: "m1", name: "Jollof", price: 1899, category: "Rice", description: "", ingredients: [], availability: true, nutritionPerServing: [], instructions: [] };
    useSubscriptionStore.setState({
      currentStep: 4, selectedMeals: [{ meal, quantity: 3 }],
      deliveryAddress: "123 Main St", fulfillmentMethod: "pickup", selectedPickupLocationId: "pickup-1",
    });
    useMealsStore.setState({ cart: [{ meal, quantity: 1, id: "c1" }] });
    resetCheckoutState();
    const s = useSubscriptionStore.getState();
    expect(s.currentStep).toBe(1);
    expect(s.selectedMeals).toEqual([]);
    expect(s.deliveryAddress).toBe("");
    expect(s.selectedPickupLocationId).toBeNull();
    expect(useMealsStore.getState().cart).toEqual([]);
  });
});
