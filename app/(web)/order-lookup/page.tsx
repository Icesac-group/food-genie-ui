"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lookupGuestOrder } from "@/lib/api/orders";

/**
 * Guest order lookup (no account): order id + the email used at checkout.
 * GET /orders/guest/:id?email= - a wrong pair simply finds nothing.
 */
export default function OrderLookupPage() {
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("orderId")) setOrderId(params.get("orderId")!);
      if (params.get("email")) setEmail(params.get("email")!);
    } catch {}
  }, []);

  const handleLookup = async () => {
    const id = orderId.trim();
    const mail = email.trim();
    if (!id || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) {
      setError("Please enter your order id and the email you used at checkout.");
      setOrder(null);
      return;
    }
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const data: any = await lookupGuestOrder(id, mail);
      const found = data?.order ?? data;
      if (!found || !(found._id ?? found.id)) {
        setError("We could not find an order with that id and email. Check both and try again.");
        return;
      }
      setOrder(found);
    } catch {
      // Graceful not-found: never reveal whether the id or the email was wrong.
      setError("We could not find an order with that id and email. Check both and try again, or email order@foodgeniemeals.ca for help.");
    } finally {
      setLoading(false);
    }
  };

  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  const totalCents =
    typeof order?.totalAmount === "number" ? order.totalAmount
    : typeof order?.totalCents === "number" ? order.totalCents
    : null;

  return (
    <div className="min-h-screen bg-[#FFF9F0] px-5 py-16">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-lg p-8 md:p-12">
        <p className="font-calligraffitti text-[#FF7C36] text-lg mb-1">FoodGenie said eat properly</p>
        <h1 className="font-recoleta text-[#222021] text-3xl mb-3">Find your order</h1>
        <p className="font-campton text-[#868686] text-sm mb-8">
          Ordered as a guest? Enter your order id and the email you used at
          checkout to see your order status. No account needed.
        </p>

        <div className="space-y-4">
          <div>
            <Label htmlFor="lookup-order-id" className="font-campton text-[#222021] text-sm mb-1 block">
              Order id
            </Label>
            <Input
              id="lookup-order-id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Your full order id"
              className="font-campton"
            />
          </div>
          <div>
            <Label htmlFor="lookup-email" className="font-campton text-[#222021] text-sm mb-1 block">
              Email used at checkout
            </Label>
            <Input
              id="lookup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="font-campton"
            />
          </div>
          <Button
            onClick={handleLookup}
            disabled={loading}
            className="w-full bg-[#FF7C36] hover:bg-[#FF6B1F] active:bg-[#FF5500] text-white font-campton py-6 text-base rounded-md"
          >
            {loading ? "Looking up..." : "Look up order"}
          </Button>
        </div>

        {error && (
          <p role="alert" className="font-campton text-sm text-red-500 mt-6">{error}</p>
        )}

        {order && (
          <div className="text-left bg-[#F9F9F9] rounded-xl p-5 mt-8">
            <h2 className="font-campton font-semibold text-[#222021] mb-2">
              Order #{String(order._id ?? order.id).slice(-8).toUpperCase()}
            </h2>
            <p className="font-campton text-sm text-[#555] mb-1">
              Status: <span className="font-semibold text-[#222021]">{order.status ?? "received"}</span>
            </p>
            {order.fulfillmentMethod && (
              <p className="font-campton text-sm text-[#555] mb-1">
                {order.fulfillmentMethod === "pickup" ? "Pickup" : "Delivery"}
                {order.deliveryAddress ? ` to ${order.deliveryAddress}` : ""}
              </p>
            )}
            {items.length > 0 && (
              <ul className="font-campton text-sm text-[#555] space-y-1 mt-3">
                {items.map((item, idx) => (
                  <li key={idx}>
                    {item.quantity ?? 1} × {item.meal?.name ?? item.name ?? "Meal"}
                  </li>
                ))}
              </ul>
            )}
            {totalCents !== null && (
              <p className="font-campton text-sm text-[#222021] font-semibold mt-3">
                Total ${(totalCents / 100).toFixed(2)}
              </p>
            )}
          </div>
        )}

        <p className="font-campton text-[#868686] text-sm mt-8">
          Have an account? <Link href="/login" className="text-[#FF7C36] underline">Log in</Link> to
          see your orders, or <Link href="/meals" className="text-[#FF7C36] underline">browse the menu</Link>.
        </p>
      </div>
    </div>
  );
}
