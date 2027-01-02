"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { X, Pencil, Trash2 } from "lucide-react";
import { useMealsStore } from "@/store/mealsStore";
import { useDeliveryStore } from "@/store/deliveryStore";
import { usePaymentStore } from "@/store/paymentStore";
import SquarePaymentSection, { SquarePaymentHandle, squareConfigured } from "@/components/payments/SquarePaymentSection";
import { toast } from "sonner";
import { PhoneInput, isValidCanadianPhone, toCanadianE164 } from "@/components/ui/phone-input";
import Link from "next/link";
import { getAccessToken } from "@/lib/api/http";
import { placeOrder } from "@/lib/checkout";
import { useRouter } from "next/navigation";

interface CheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CheckoutModal = ({ open, onOpenChange }: CheckoutModalProps) => {
  const router = useRouter();
  const [placing, setPlacing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const squareRef = useRef<SquarePaymentHandle>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  // Guest checkout: signed-out visitors order with name/email/phone/address,
  // no account needed. Re-checked each time the modal opens.
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestStreet, setGuestStreet] = useState("");
  const [guestUnit, setGuestUnit] = useState("");
  const [guestCity, setGuestCity] = useState("");
  const [guestPostal, setGuestPostal] = useState("");
  const [guestErrors, setGuestErrors] = useState<Record<string, string>>({});
  const fulfillmentMethod = useMealsStore((state) => state.fulfillmentMethod);
  const isGuest = signedIn === false;
  const [editedPreferences, setEditedPreferences] = useState("");

  const cart = useMealsStore((state) => state.cart);
  const updateCartItemQuantity = useMealsStore(
    (state) => state.updateCartItemQuantity
  );
  const removeFromCart = useMealsStore((state) => state.removeFromCart);
  const updateCartItemPreferences = useMealsStore(
    (state) => state.updateCartItemPreferences
  );
  const getCartSubtotal = useMealsStore((state) => state.getCartSubtotal);
  const getDeliveryFee = useMealsStore((state) => state.getDeliveryFee);
  const getCartTotal = useMealsStore((state) => state.getCartTotal);

  const getSelectedAddress = useDeliveryStore(
    (state) => state.getSelectedAddress
  );

  const {
    selectedPaymentMethod,
    needsCutlery,
    phoneNumber,
    setPaymentMethod,
    setNeedsCutlery,
    setPhoneNumber,
  } = usePaymentStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) setSignedIn(!!getAccessToken());
  }, [open]);

  const selectedAddress = mounted ? getSelectedAddress() : null;

  const subtotal = getCartSubtotal() / 100;
  const deliveryFee = getDeliveryFee() / 100;
  const total = getCartTotal() / 100; // already includes delivery fee

  // Filter items with preferences - MOVED BEFORE useEffect
  const itemsWithPreferences = cart.filter(
    (item) => item.preferences && item.preferences.trim() !== ""
  );

  // Debug logging - MOVED AFTER itemsWithPreferences is defined
  useEffect(() => {
    console.log("Cart items:", cart);
    console.log("Items with preferences:", itemsWithPreferences);
  }, [cart, itemsWithPreferences]);

  const handlePaymentMethodChange = (value: string) => {
    setPaymentMethod(value as "cash" | "card");
  };

  const handleEditPreferences = (
    itemId: string,
    currentPreferences: string
  ) => {
    setEditingItemId(itemId);
    setEditedPreferences(currentPreferences);
  };

  const handleSavePreferences = () => {
    if (editingItemId) {
      updateCartItemPreferences(editingItemId, editedPreferences);
      toast.success("Preferences updated");
      setEditingItemId(null);
      setEditedPreferences("");
    }
  };

  const handleRemovePreferences = (itemId: string) => {
    updateCartItemPreferences(itemId, undefined);
    toast.success("Preferences removed");
  };

  const validateGuest = (): boolean => {
    const errors: Record<string, string> = {};
    if (!guestName.trim()) errors.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim()))
      errors.email = "Please enter a valid email for your order updates.";
    if (!isValidCanadianPhone(phoneNumber))
      errors.phone = "Please enter a valid Canadian phone number.";
    if (fulfillmentMethod === "delivery") {
      if (!guestStreet.trim()) errors.street = "Please enter your street address.";
      if (!guestCity.trim()) errors.city = "Please enter your city.";
      if (!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(guestPostal.trim()))
        errors.postal = "Please enter a valid Canadian postal code (e.g. M4B 1B3).";
    }
    setGuestErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePlaceOrder = async () => {
    if (isGuest) {
      if (!validateGuest()) {
        toast.error("Please check your guest details and try again.");
        return;
      }
    } else if (!isValidCanadianPhone(phoneNumber)) {
      toast.error("Please enter a valid Canadian phone number");
      return;
    }

    setPlacing(true);
    try {
      const payment = selectedPaymentMethod === "card"
        ? await squareRef.current!.getPaymentChoice()
        : undefined;
      await placeOrder({
        items: cart.map((i) => ({ mealId: i.meal._id, name: i.meal.name, quantity: i.quantity })),
        fulfillmentMethod,
        deliveryAddress: isGuest
          ? fulfillmentMethod === "delivery"
            ? [guestUnit.trim() ? `Unit ${guestUnit.trim()}` : "", guestStreet.trim(), guestCity.trim(), guestPostal.trim().toUpperCase()]
                .filter(Boolean).join(", ")
            : undefined
          : selectedAddress ? JSON.stringify(selectedAddress) : undefined,
        notes: `Payment: ${selectedPaymentMethod}${needsCutlery ? ", needs cutlery" : ""}`,
        totalCents: getCartTotal(),
        payment,
        guest: isGuest
          ? { name: guestName.trim(), email: guestEmail.trim(), phone: toCanadianE164(phoneNumber) }
          : undefined,
      });
      toast.success("Order placed successfully!");
      onOpenChange(false);
      router.push("/order-confirmation");
    } catch (e: any) {
      // Stay in checkout on failure; order is not marked complete (#11).
      toast.error(e?.message || "Order failed. Please try again.");
    } finally { setPlacing(false); }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto p-0 gap-0">
          <DialogHeader className="p-6 pb-4 border-b sticky top-0 bg-white z-10">
            <div className="flex items-center justify-between">
              <DialogTitle className="font-campton text-[#868686] text-base font-normal">
                Order summary
              </DialogTitle>
              <button
                onClick={() => onOpenChange(false)}
                className="text-[#868686] hover:text-[#222021] active:text-[#000] p-1 rounded transition-colors cursor-pointer active:scale-95"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {/* Guest details (signed out only) */}
            {isGuest && (
              <div className="border border-[#FFD4B3] bg-[#FFF9F0] rounded-lg p-4 space-y-4">
                <div>
                  <h3 className="font-campton text-[#222021] text-base font-semibold">
                    Continue as guest - no account needed
                  </h3>
                  <p className="font-campton text-[#868686] text-sm mt-1">
                    FoodGenie said eat properly. Add your details and we will
                    email your order updates. Prefer an account?{" "}
                    <Link href="/login" className="text-[#FF7C36] underline">Log in</Link>{" "}
                    or{" "}
                    <Link href="/signup" className="text-[#FF7C36] underline">create an account</Link>{" "}
                    - your cart stays saved either way.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="guest-name" className="font-campton text-[#222021] text-sm mb-1 block">Full name</Label>
                    <Input id="guest-name" autoComplete="name" value={guestName}
                      onChange={(e) => setGuestName(e.target.value)} placeholder="Your name"
                      aria-invalid={!!guestErrors.name} className="font-campton" />
                    {guestErrors.name && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.name}</p>}
                  </div>
                  <div>
                    <Label htmlFor="guest-email" className="font-campton text-[#222021] text-sm mb-1 block">Email</Label>
                    <Input id="guest-email" type="email" autoComplete="email" value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)} placeholder="you@example.com"
                      aria-invalid={!!guestErrors.email} className="font-campton" />
                    {guestErrors.email && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.email}</p>}
                  </div>
                </div>
                <div>
                  <Label className="font-campton text-[#222021] text-sm mb-1 block">Phone number</Label>
                  <PhoneInput value={phoneNumber} onChange={(value) => setPhoneNumber(value)} error={!!guestErrors.phone} />
                  {guestErrors.phone && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.phone}</p>}
                </div>
                {fulfillmentMethod === "delivery" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <Label htmlFor="guest-street" className="font-campton text-[#222021] text-sm mb-1 block">Street address</Label>
                        <Input id="guest-street" autoComplete="street-address" value={guestStreet}
                          onChange={(e) => setGuestStreet(e.target.value)} placeholder="123 Main St"
                          aria-invalid={!!guestErrors.street} className="font-campton" />
                        {guestErrors.street && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.street}</p>}
                      </div>
                      <div>
                        <Label htmlFor="guest-unit" className="font-campton text-[#222021] text-sm mb-1 block">Unit (optional)</Label>
                        <Input id="guest-unit" value={guestUnit}
                          onChange={(e) => setGuestUnit(e.target.value)} placeholder="1208"
                          className="font-campton" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="guest-city" className="font-campton text-[#222021] text-sm mb-1 block">City</Label>
                        <Input id="guest-city" autoComplete="address-level2" value={guestCity}
                          onChange={(e) => setGuestCity(e.target.value)} placeholder="Toronto"
                          aria-invalid={!!guestErrors.city} className="font-campton" />
                        {guestErrors.city && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.city}</p>}
                      </div>
                      <div>
                        <Label htmlFor="guest-postal" className="font-campton text-[#222021] text-sm mb-1 block">Postal code</Label>
                        <Input id="guest-postal" autoComplete="postal-code" value={guestPostal}
                          onChange={(e) => setGuestPostal(e.target.value)} placeholder="M4B 1B3"
                          aria-invalid={!!guestErrors.postal} className="font-campton" />
                        {guestErrors.postal && <p className="font-campton text-xs text-red-500 mt-1">{guestErrors.postal}</p>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Order Preferences Section */}
            {itemsWithPreferences.length > 0 && (
              <div className="space-y-4">
                {itemsWithPreferences.map((item) => (
                  <div
                    key={item.id}
                    className="border border-[#E0E0E0] rounded-lg p-4"
                  >
                    <div className="mb-3">
                      <p className="font-campton text-[#868686] text-sm mb-3">
                        We'll prepare this meal with your special requests:
                      </p>

                      {editingItemId === item.id ? (
                        <div>
                          <Textarea
                            value={editedPreferences}
                            onChange={(e) =>
                              setEditedPreferences(e.target.value)
                            }
                            rows={4}
                            className="w-full mb-2 font-campton text-[#868686] text-sm"
                          />
                          <div className="flex gap-2">
                            <Button
                              onClick={handleSavePreferences}
                              className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton"
                              size="sm"
                            >
                              Save
                            </Button>
                            <Button
                              onClick={() => setEditingItemId(null)}
                              variant="outline"
                              className="font-campton"
                              size="sm"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#E8E8E8] rounded-lg p-4 relative">
                          <button
                            onClick={() =>
                              handleEditPreferences(item.id, item.preferences!)
                            }
                            className="absolute top-3 right-3 text-[#FF7C36] hover:text-[#FF6B1F] active:text-[#FF5500] p-1 rounded transition-colors cursor-pointer active:scale-95"
                            aria-label="Edit preferences"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <div className="space-y-1 pr-8">
                            {typeof item.preferences === "string"
                              ? item.preferences
                                  .split("\n")
                                  .map((pref, idx) => (
                                    <p
                                      key={idx}
                                      className="font-campton text-[#868686] text-sm"
                                    >
                                      {pref}
                                    </p>
                                  ))
                              : null}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Need Cutlery */}
            <div className="border border-[#E0E0E0] rounded-lg p-4">
              <h3 className="font-campton text-[#222021] text-base font-semibold mb-2">
                Need cutlery?
              </h3>
              <p className="font-campton text-[#868686] text-sm mb-3">
                Help us minimize waste. Only ask for cutlery when you need it.
              </p>
              <RadioGroup
                value={needsCutlery ? "yes" : "no"}
                onValueChange={(value) => setNeedsCutlery(value === "yes")}
                className="flex gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="yes" id="cutlery-yes" />
                  <Label
                    htmlFor="cutlery-yes"
                    className="font-campton text-[#222021] text-sm cursor-pointer"
                  >
                    Yes
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="no" id="cutlery-no" />
                  <Label
                    htmlFor="cutlery-no"
                    className="font-campton text-[#222021] text-sm cursor-pointer"
                  >
                    No
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {/* Delivery Address */}
            {mounted && !isGuest && selectedAddress && (
              <div className="border border-[#E0E0E0] rounded-lg p-4">
                <h3 className="font-campton text-[#222021] text-base font-semibold mb-3">
                  Delivery address
                </h3>
                <div className="relative w-full h-32 rounded-lg overflow-hidden mb-3 bg-gray-200">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="font-campton text-[#868686] text-sm">
                      Map View
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="text-[#FF7C36] mt-0.5">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="currentColor"
                    >
                      <path d="M8 0C5.243 0 3 2.243 3 5c0 4.5 5 11 5 11s5-6.5 5-11c0-2.757-2.243-5-5-5zm0 7.5c-1.381 0-2.5-1.119-2.5-2.5S6.619 2.5 8 2.5s2.5 1.119 2.5 2.5S9.381 7.5 8 7.5z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-campton text-[#222021] text-sm font-medium">
                      {selectedAddress.apartmentUnit},{" "}
                      {selectedAddress.buildingName}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Phone Number (guests give theirs in the guest form above) */}
            {!isGuest && (
            <div className="border border-[#E0E0E0] rounded-lg p-4">
              <Label className="font-campton text-[#222021] text-base font-semibold mb-3 block">
                Add your phone number
              </Label>
              <PhoneInput
                value={phoneNumber}
                onChange={(value) => setPhoneNumber(value)}
              />
            </div>
            )}

            {/* Payment Method */}
            <div className="border border-[#E0E0E0] rounded-lg p-4">
              <h3 className="font-campton text-[#222021] text-base font-semibold mb-2">
                Payment method
              </h3>
              <p className="font-campton text-[#868686] text-sm mb-3">
                Choose your preferred payment method
              </p>
              <RadioGroup
                value={selectedPaymentMethod}
                onValueChange={handlePaymentMethodChange}
                className="flex gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="cash" id="payment-cash" />
                  <Label
                    htmlFor="payment-cash"
                    className="font-campton text-[#222021] text-sm cursor-pointer"
                  >
                    Cash
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="card" id="payment-card" />
                  <Label
                    htmlFor="payment-card"
                    className="font-campton text-[#222021] text-sm cursor-pointer"
                  >
                    Card
                  </Label>
                </div>
              </RadioGroup>

              {selectedPaymentMethod === "card" && (
                <div className="mt-4">
                  <SquarePaymentSection ref={squareRef} idPrefix="checkout" allowSaveCard={!isGuest} />
                </div>
              )}
            </div>

            {/* Summary */}
            <div className="border border-[#E0E0E0] rounded-lg p-4">
              <h3 className="font-campton text-[#222021] text-base font-semibold mb-4">
                Summary
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="font-campton text-[#222021] text-sm">
                    Meals
                  </span>
                  <span className="font-campton text-[#222021] text-sm">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-campton text-[#222021] text-sm">
                    Delivery Fee
                  </span>
                  <span className="font-campton text-[#222021] text-sm">
                    ${deliveryFee.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="border-t border-[#E0E0E0] mt-4 pt-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-recoleta text-[#222021] text-xl font-bold">
                    Total
                  </span>
                  <span className="font-recoleta text-[#222021] text-xl font-bold">
                    ${total.toFixed(2)}
                  </span>
                </div>
                <button className="font-campton text-[#868686] text-xs hover:text-[#FF7C36] active:text-[#FF6B1F] flex items-center gap-1 transition-colors cursor-pointer">
                  ⓘ Fees Information
                </button>
              </div>
            </div>

            {/* Place Order Button */}
            <Button
              disabled={placing} onClick={handlePlaceOrder}
              className="w-full bg-[#FF7C36] hover:bg-[#FF6B1F] active:bg-[#FF5500] text-white font-campton py-6 text-base rounded-md"
              size="sm"
            >
              {placing ? "Placing order..." : isGuest ? "Place guest order" : "Pay To Order"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
};

export default CheckoutModal;
