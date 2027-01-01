"use client";
import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ArrowLeft, Lock, Truck, Store, MapPin, Clock } from "lucide-react";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { useDeliveryConfigStore } from "@/store/deliveryConfigStore";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { placeOrder } from "@/lib/checkout";
import SquarePaymentSection, { SquarePaymentHandle } from "@/components/payments/SquarePaymentSection";

const PaymentStep = () => {
  const router = useRouter();

  const previousStep = useSubscriptionStore((s) => s.previousStep);
  const selectedMeals = useSubscriptionStore((s) => s.selectedMeals);
  const getMealsSubtotal = useSubscriptionStore((s) => s.getMealsSubtotal);
  const getDeliveryFee = useSubscriptionStore((s) => s.getDeliveryFee);
  const getOrderTotal = useSubscriptionStore((s) => s.getOrderTotal);
  const getMealsCount = useSubscriptionStore((s) => s.getMealsCount);
  const deliveryAddress = useSubscriptionStore((s) => s.deliveryAddress);
  const [placing, setPlacing] = useState(false);
  const fulfillmentMethod = useSubscriptionStore((s) => s.fulfillmentMethod);
  const selectedPickupLocationId = useSubscriptionStore((s) => s.selectedPickupLocationId);

  const isFreeDeliveryFn = useDeliveryConfigStore((s) => s.isFreeDelivery);
  const pickupLocations = useDeliveryConfigStore((s) => s.pickupLocations);

  const squareRef = useRef<SquarePaymentHandle>(null);

  const subtotal = getMealsSubtotal() / 100;
  const fee = getDeliveryFee() / 100;   // 0 for pickup, or 0 if free delivery threshold met
  const total = getOrderTotal() / 100;
  const mealsCount = getMealsCount();

  const isPickup = fulfillmentMethod === "pickup";
  const feeIsFree = isPickup || isFreeDeliveryFn(mealsCount);
  const selectedPickup = pickupLocations.find((l) => l.id === selectedPickupLocationId);

  const getFirstDeliveryDate = () => {
    const today = new Date();
    const daysUntilMonday = (8 - today.getDay()) % 7 || 7;
    const next = new Date(today);
    next.setDate(today.getDate() + daysUntilMonday);
    return next.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  };

  const handleCompletePayment = async () => {
    setPlacing(true);
    try {
      const payment = await squareRef.current!.getPaymentChoice();
      // Creates the order on the backend; throws on failure so we stay in
      // checkout with an error and nothing is marked complete (issue #11).
      // Success clears all checkout state (issue #12) via placeOrder.
      await placeOrder({
        items: selectedMeals.map((i) => ({ mealId: i.meal._id, name: i.meal.name, quantity: i.quantity })),
        fulfillmentMethod,
        deliveryAddress,
        pickupLocation: selectedPickup ? `${selectedPickup.name}, ${selectedPickup.address} (${selectedPickup.pickupDays})` : undefined,
        totalCents: getOrderTotal(),
        payment,
      });
      toast.success("Order placed!");
      router.push("/order-confirmation");
    } catch (e: any) {
      toast.error(e?.message || "Payment/order failed. Please try again.");
    } finally { setPlacing(false); }
  };

  return (
    <div className="p-6 md:p-12">
      {/* Back */}
      <button onClick={previousStep} className="flex items-center gap-2 text-[#868686] hover:text-[#FF7C36] active:text-[#FF6B1F] transition-colors mb-6 min-h-[44px]">
        <ArrowLeft className="w-5 h-5" />
        <span className="font-campton text-sm">Back</span>
      </button>
      <div className="text-center mb-8">
        <p className="font-calligraffitti text-[#FF7C36] text-lg mb-2">Almost there!</p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl mb-3">Make Your Payment</h1>
        <p className="font-campton text-[#868686] text-sm">
          Secure checkout for your {mealsCount} selected {mealsCount === 1 ? "meal" : "meals"}
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
        {/* Payment Form */}
        <div className="border border-[#E0E0E0] rounded-2xl p-6">
          <h3 className="font-campton text-[#222021] text-lg font-semibold mb-2">Payment Method</h3>
          <p className="font-campton text-[#868686] text-sm mb-6">Choose how you'd like to pay</p>

          <RadioGroup value="card" className="mb-6">
            <div className="flex items-center space-x-2 p-3 border border-[#FF7C36] rounded-lg bg-[#FFF9F0]">
              <RadioGroupItem value="card" id="card" />
              <Label htmlFor="card" className="font-campton text-[#222021] text-sm cursor-pointer flex-1">Credit / Debit Card</Label>
            </div>
          </RadioGroup>
          <div className="space-y-4">
            <SquarePaymentSection ref={squareRef} idPrefix="sub" />
            <Button disabled={placing} onClick={handleCompletePayment} className="w-full bg-[#FF7C36] hover:bg-[#FF6B1F] active:bg-[#FF5500] text-white font-campton py-6 text-base mt-4">
              {placing ? "Placing order..." : `Pay $${total.toFixed(2)}`}
              {isPickup ? " (Pickup — no delivery fee)" : feeIsFree ? " (Free delivery applied)" : ""}
            </Button>
            <div className="flex items-center justify-center gap-2 text-[#868686] text-xs font-campton">
              <Lock className="w-3 h-3" /><span>Secure payment by Square</span>
            </div>
          </div>
        </div>
        {/* Order Summary */}
        <div className="border border-[#E0E0E0] rounded-2xl p-6">
          <h3 className="font-campton text-[#222021] text-lg font-semibold mb-1">Order Summary</h3>
          <p className="font-campton text-[#868686] text-sm mb-6">
            {mealsCount} {mealsCount === 1 ? "meal" : "meals"} selected
          </p>

          {/* Fulfillment badge */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg mb-5 ${isPickup ? "bg-blue-50 border border-blue-200" : "bg-[#FFF9F0] border border-[#FFD4B3]"}`}>
            {isPickup
              ? <Store className="w-4 h-4 text-blue-500 flex-shrink-0" />
              : <Truck className="w-4 h-4 text-[#FF7C36] flex-shrink-0" />
            }
            <span className={`font-campton text-xs font-medium ${isPickup ? "text-blue-600" : "text-[#FF7C36]"}`}>
              {isPickup ? "Pickup order" : "Delivery order"}
            </span>
          </div>

          {/* Meal line items */}
          <div className="space-y-3 mb-6 max-h-44 overflow-y-auto pr-1">
            {selectedMeals.map((item) => (
              <div key={item.meal._id} className="flex justify-between items-center">
                <div>
                  <p className="font-campton text-[#222021] text-sm truncate max-w-[180px]">{item.meal.name}</p>
                  <p className="font-campton text-[#9B9B9B] text-xs">{item.quantity} × ${(item.meal.price / 100).toFixed(2)}</p>
                </div>
                <span className="font-campton text-[#222021] text-sm font-semibold">${((item.meal.price * item.quantity) / 100).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3 mb-4 border-t border-[#F0F0F0] pt-4">
            <div className="flex justify-between">
              <span className="font-campton text-[#222021] text-sm">Food Subtotal</span>
              <span className="font-campton text-[#222021] text-sm">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-campton text-[#222021] text-sm">
                {isPickup ? "Pickup" : "Delivery"}
              </span>
              {feeIsFree ? (
                <span className="font-campton text-green-600 text-sm font-semibold">
                  {isPickup ? "FREE 🛍️" : "FREE 🎉"}
                </span>
              ) : (
                <span className="font-campton text-[#222021] text-sm">${fee.toFixed(2)}</span>
              )}
            </div>

            {/* Confirmation banners */}
            {isPickup && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                <p className="font-campton text-blue-700 text-xs font-medium">
                  🛍️ No delivery fee — you've chosen pickup!
                </p>
              </div>
            )}
            {!isPickup && feeIsFree && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <p className="font-campton text-green-700 text-xs font-medium">
                  🎉 Free delivery applied to your order!
                </p>
              </div>
            )}
          </div>

          {/* Total */}
          <div className="border-t border-[#E0E0E0] pt-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="font-recoleta text-[#222021] text-xl font-bold">Total</span>
              <span className="font-recoleta text-[#FF7C36] text-2xl font-bold">${total.toFixed(2)}</span>
            </div>
            {feeIsFree && (
              <p className="font-campton text-green-600 text-xs mt-1">
                {isPickup ? "Includes free pickup" : "Includes FREE delivery"}
              </p>
            )}
          </div>

          {/* Fulfillment details */}
          <div className="bg-[#F9F9F9] rounded-lg p-4">
            <h4 className="font-campton text-[#222021] text-sm font-semibold mb-3">
              {isPickup ? "Pickup Details" : "Delivery Details"}
            </h4>

            {isPickup && selectedPickup ? (
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <Store className="w-3.5 h-3.5 text-[#868686] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-campton text-[#222021] text-xs font-medium">{selectedPickup.name}</p>
                    <p className="font-campton text-[#868686] text-xs">{selectedPickup.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#868686] flex-shrink-0 mt-0.5" />
                  <p className="font-campton text-[#868686] text-xs">{selectedPickup.pickupDays}</p>
                </div>
                {selectedPickup.instructions && (
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#868686] flex-shrink-0 mt-0.5" />
                    <p className="font-campton text-[#868686] text-xs">{selectedPickup.instructions}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="font-campton text-[#868686] text-xs">First delivery</span>
                  <span className="font-campton text-[#222021] text-xs font-medium">{getFirstDeliveryDate()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-campton text-[#868686] text-xs">Billing</span>
                  <span className="font-campton text-[#222021] text-xs font-medium">Pay per order</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentStep;
