"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { images } from "@/public/images/images";
import SubscriptionStepper from "@/components/PageLayout/Subscription/SubscriptionStepper";
import MealSelectionStep from "@/components/PageLayout/Subscription/MealSelectionStep";
import RegisterStep from "@/components/PageLayout/Subscription/RegisterStep";
import AddressStep from "@/components/PageLayout/Subscription/AddressStep";
import PaymentStep from "@/components/PageLayout/Subscription/PaymentStep";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { getCurrentUser } from "@/lib/api/auth";
import { getAccessToken } from "@/lib/api/http";
import { getAuthState } from "@/lib/auth-state";

const SubscribePage = () => {
  const { FoodMenu } = images();
  const currentStep = useSubscriptionStore((state) => state.currentStep);
  const goToStep = useSubscriptionStore((state) => state.goToStep);
  const setRegistrationData = useSubscriptionStore(
    (state) => state.setRegistrationData
  );
  const phoneNumber = useSubscriptionStore((state) => state.phoneNumber);
  const checkoutRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  const [registerChecked, setRegisterChecked] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);

  // Signed-in users see 3 steps (Meals, Address, Payment); guests see 4.
  // Recheck on step change so registering/logging in mid-checkout updates it.
  useEffect(() => {
    setIsSignedIn(!!getAuthState());
  }, [currentStep]);

  // On every step change (not initial load), bring the top of the checkout
  // back into view so the user doesn't have to scroll up to continue, and
  // move focus to the new step heading for keyboard/screen-reader users.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const container = checkoutRef.current;
    if (!container) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    container.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
    const heading = container.querySelector<HTMLElement>(
      "[data-step-content] h1"
    );
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, [currentStep]);

  // Already signed in: skip Register entirely (Meals -> Address).
  // Stepper hides Register entirely for signed-in users (3 steps).
  useEffect(() => {
    if (currentStep !== 2) { setRegisterChecked(false); return; }
    let cancelled = false;
    (async () => {
      const user = getAccessToken() ? await getCurrentUser() : null;
      if (!cancelled && !user) { setRegisterChecked(true); setIsSignedIn(false); }
      if (!cancelled && user) {
        setIsSignedIn(true);
        setRegistrationData({
          email: user.email,
          phoneNumber: phoneNumber || "",
          password: "",
          agreedToTerms: true,
        });
        goToStep(3);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <MealSelectionStep />;
      case 2:
        // While verifying a stored token, show neither form nor interstitial.
        return registerChecked ? (
          <RegisterStep />
        ) : (
          <div className="p-6 md:p-12 max-w-2xl mx-auto text-center font-campton text-[#868686]">
            Continuing checkout…
          </div>
        );
      case 3:
        return <AddressStep />;
      case 4:
        return <PaymentStep />;
      default:
        return <MealSelectionStep />;
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9F0] relative">
      {/* Background Image */}
      <div className="absolute inset-0 h-64 md:h-80">
        <Image
          src={FoodMenu}
          alt="Background"
          fill
          className="object-cover"
          sizes="100vw"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(259.68deg, rgba(151, 151, 151, 0.225413) -64.02%, rgba(74, 74, 74, 0.365347) 27.86%, rgba(0, 0, 0, 0.5) 66.86%)",
          }}
        />
      </div>

      {/* Content */}
      <div
        ref={checkoutRef}
        className="relative z-10 container mx-auto px-5 md:px-[97px] pt-12 scroll-mt-24"
      >
        {/* Stepper */}
        <div className="bg-white rounded-t-2xl p-6 shadow-lg">
          <SubscriptionStepper hideRegister={isSignedIn} />
        </div>

        {/* Step Content */}
        <div
          data-step-content
          className="bg-white rounded-b-2xl shadow-lg min-h-[600px]"
        >
          {renderStep()}
        </div>
      </div>
    </div>
  );
};

export default SubscribePage;
