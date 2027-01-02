"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadConfirmation, OrderConfirmation } from "@/lib/checkout";

export default function OrderConfirmationPage() {
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  useEffect(() => { setConfirmation(loadConfirmation()); }, []);
  return (
    <div className="min-h-screen bg-[#FFF9F0] px-5 py-16">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-lg p-8 md:p-12 text-center">
        <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl mb-3">Thank you — order received!</h1>
        {confirmation ? (
          <>
            <p className="font-campton text-[#868686] text-sm mb-6">
              Order {confirmation.orderId ? <span className="font-semibold text-[#222021]">#{confirmation.orderId.slice(-8).toUpperCase()}</span> : ""} is{" "}
              <span className="font-semibold text-[#222021]">{confirmation.status}</span>. Total{" "}
              <span className="font-semibold text-[#222021]">${(confirmation.totalCents / 100).toFixed(2)}</span>.
            </p>
            <div className="text-left bg-[#F9F9F9] rounded-xl p-5 mb-6">
              <h2 className="font-campton font-semibold text-[#222021] mb-2">Your meals</h2>
              <ul className="font-campton text-sm text-[#555] space-y-1">
                {confirmation.items.map((i, idx) => <li key={idx}>{i.quantity} × {i.name}</li>)}
              </ul>
            </div>
            <div className="text-left mb-8">
              <h2 className="font-campton font-semibold text-[#222021] mb-2">What happens next</h2>
              {confirmation.fulfillmentMethod === "pickup" ? (
                <p className="font-campton text-sm text-[#868686]">
                  We will prepare your meals for pickup{confirmation.pickupLocation ? <> at <span className="font-semibold text-[#222021]">{confirmation.pickupLocation}</span></> : ""}.
                  Bring this confirmation when you come. We will contact you if anything changes.
                </p>
              ) : (
                <p className="font-campton text-sm text-[#868686]">
                  We will prepare your meals and deliver them to your address on your delivery day.
                  Keep your phone nearby in case the driver needs you.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="font-campton text-[#868686] text-sm mb-8">
            If you just placed an order, it has been received. Check your email for updates, or build a new week below.
          </p>
        )}
        {confirmation?.guest && confirmation.orderId && (
          <p className="font-campton text-[#868686] text-sm mb-8">
            Keep your full order id <span className="font-semibold text-[#222021] break-all">{confirmation.orderId}</span> and
            check your order anytime at{" "}
            <Link href={`/order-lookup?orderId=${encodeURIComponent(confirmation.orderId)}${confirmation.email ? `&email=${encodeURIComponent(confirmation.email)}` : ""}`} className="text-[#FF7C36] underline">
              order lookup
            </Link>{" "}
            with the email you used at checkout.
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/subscribe"><Button className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton py-6 px-8">Build Your Week</Button></Link>
          <Link href="/home"><Button variant="outline" className="font-campton py-6 px-8">Back to Home</Button></Link>
        </div>
      </div>
    </div>
  );
}
