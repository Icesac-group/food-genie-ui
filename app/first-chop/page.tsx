"use client";
import React, { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Clock } from "lucide-react";
import { images } from "@/public/images/images";
import { mealImageFor } from "@/lib/meal-images";
import { isValidEmail } from "@/lib/api/waitlist";
import {
  DISH_OPTIONS, FirstChopStatus, Reservation,
  getFirstChopStatus, reserveFirstChop,
} from "@/lib/api/first-chop";

const inputClass =
  "w-full rounded-xl border border-[#E8D9C8] bg-white px-4 py-3 font-campton text-sm text-[#222021] placeholder:text-[#B8AFA6] focus:border-[#FF7C36] focus:outline-none";

function ReserveForm() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<FirstChopStatus | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dishes, setDishes] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState("");
  const [allergies, setAllergies] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ already: boolean; reservation: Reservation } | null>(null);

  useEffect(() => {
    getFirstChopStatus().then(setStatus).catch(() => setStatus(null));
  }, []);

  const full = status !== null && status.remaining <= 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Please add your name.");
    if (!isValidEmail(email)) return setError("Please add a valid email.");
    if (phone.replace(/\D/g, "").length < 7) return setError("Please add a phone number we can reach you on.");
    if (!consent) return setError("Please tick the consent box so we can contact you about your pack.");
    setBusy(true);
    try {
      const result = await reserveFirstChop({
        name, email, phone, dishInterests: dishes, suggestions, allergies,
        search: searchParams.toString(),
      });
      setDone({ already: result.alreadyReserved, reservation: result.reservation });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    const reserved = done.reservation.status === "reserved";
    return (
      <div className="rounded-3xl border border-[#F0E2D4] bg-white p-8 text-center shadow-sm">
        <p className="font-calligraffitti text-lg text-[#FF7C36]">FoodGenie said eat properly</p>
        <h2 className="mt-2 font-recoleta text-3xl text-[#222021]">
          {reserved ? "You're first to chop." : "You're on the First Chop waitlist."}
        </h2>
        <p className="mx-auto mt-4 max-w-md font-campton text-sm leading-relaxed text-[#5C554E]">
          {done.already ? "We already had your reservation, no duplicate created. " : ""}
          {reserved
            ? "Your First Chop Pack is reserved. No payment has been taken. Once our licensed kitchen date is confirmed, we will email and text you the cook date and a payment link for the $45 founding price."
            : "The 8 founding packs are spoken for, so you are first in line if a pack opens up or we run a second batch. No payment has been taken."}
        </p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-[#FF7C36] px-6 py-2.5 font-campton text-sm font-semibold text-white hover:bg-[#FF6B1F]">
          Back to FoodGenie
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-[#F0E2D4] bg-white p-6 shadow-sm sm:p-8">
      <h2 className="font-recoleta text-2xl text-[#222021]">
        {full ? "Join the First Chop waitlist" : "Reserve your pack"}
      </h2>
      <p className="mt-2 flex items-start gap-2 font-campton text-sm leading-relaxed text-[#5C554E]">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7C36]" />
        No payment today. The cook date is confirmed once our licensed kitchen
        is locked, then we send you the date and a payment link. If the date
        does not work for you, you can pass, nothing charged.
      </p>
      {status && (
        <p className="mt-3 font-campton text-sm font-semibold text-[#FF7C36]" aria-live="polite">
          {full
            ? "All 8 founding packs are reserved. Join the waitlist below."
            : `${status.remaining} of ${status.capacity} founding packs left.`}
        </p>
      )}
      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor="fc-name" className="mb-1 block font-campton text-sm font-semibold text-[#222021]">Name</label>
          <input id="fc-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" />
        </div>
        <div>
          <label htmlFor="fc-email" className="mb-1 block font-campton text-sm font-semibold text-[#222021]">Email</label>
          <input id="fc-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
        </div>
        <div>
          <label htmlFor="fc-phone" className="mb-1 block font-campton text-sm font-semibold text-[#222021]">Phone</label>
          <input id="fc-phone" type="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="647-555-0100" />
        </div>
        <fieldset>
          <legend className="mb-2 font-campton text-sm font-semibold text-[#222021]">
            Which dishes are you hoping for? (pick any)
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DISH_OPTIONS.map((dish) => {
              const active = dishes.includes(dish.value);
              return (
                <button
                  key={dish.value} type="button" aria-pressed={active}
                  onClick={() => setDishes(active ? dishes.filter((d) => d !== dish.value) : [...dishes, dish.value])}
                  className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-left font-campton text-sm transition-colors ${
                    active ? "border-[#FF7C36] bg-[#FFF1E4] font-semibold text-[#222021]" : "border-[#E8D9C8] bg-white text-[#5C554E] hover:border-[#FF7C36]"
                  }`}
                >
                  {active && <Check className="h-4 w-4 shrink-0 text-[#FF7C36]" />}
                  {dish.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 font-campton text-xs text-[#8A8078]">
            Final 3 meals are confirmed with our kitchen team. Your picks help us choose.
          </p>
        </fieldset>
        <div>
          <label htmlFor="fc-suggestions" className="mb-1 block font-campton text-sm font-semibold text-[#222021]">
            None of the above? Suggest a dish (optional)
          </label>
          <input id="fc-suggestions" className={inputClass} value={suggestions} onChange={(e) => setSuggestions(e.target.value)} placeholder="Ofada? Pepper soup? Moi moi? Suya?" maxLength={500} />
        </div>
        <div>
          <label htmlFor="fc-allergies" className="mb-1 block font-campton text-sm font-semibold text-[#222021]">
            Allergies or dietary notes (optional)
          </label>
          <input id="fc-allergies" className={inputClass} value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Anything our cook should know" maxLength={500} />
        </div>
        <label className="flex items-start gap-3 font-campton text-sm text-[#5C554E]">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#FF7C36]" />
          <span>Yes, contact me by email and phone about my First Chop Pack, the cook date and the payment link.</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-[#FFF1E4] px-4 py-3 font-campton text-sm text-[#B34700]">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-full bg-[#FF7C36] px-6 py-3.5 font-campton text-base font-semibold text-white transition-colors hover:bg-[#FF6B1F] disabled:opacity-50">
          {busy ? "Reserving…" : full ? "Join the waitlist" : "Reserve my First Chop Pack — $45, no payment today"}
        </button>
      </div>
    </form>
  );
}

export default function FirstChopPage() {
  const { logo } = images();
  const jollof = mealImageFor("Jollof Rice");
  const egusi = mealImageFor("Egusi Soup");
  return (
    <main className="min-h-screen bg-[#FFF8EF]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        <div className="flex justify-center">
          <Image src={logo} alt="FoodGenie" width={255} height={241} priority className="h-auto w-28 sm:w-36" />
        </div>
        <p className="mt-6 text-center font-campton text-sm font-semibold uppercase tracking-wide text-[#FF7C36]">
          FoodGenie said eat properly
        </p>
        <h1 className="mt-3 text-center font-recoleta text-4xl leading-tight text-[#222021] sm:text-5xl">
          The First Chop Pack
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-center font-campton text-base leading-relaxed text-[#5C554E]">
          Our 3-meal founding tasting pack, cooked fresh in Toronto by our kitchen team.
          <strong className="text-[#222021]"> $45 founding price</strong>, regular $54.
          Only <strong className="text-[#222021]">8 packs</strong> from the first test cook.
          Be first to chop. No long talk.
        </p>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {jollof && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={jollof.src} alt={jollof.alt} className="aspect-[4/5] w-full rounded-3xl object-cover" />
              )}
              {egusi && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={egusi.src} alt={egusi.alt} className="mt-8 aspect-[4/5] w-full rounded-3xl object-cover" />
              )}
            </div>
            <div className="rounded-3xl border border-[#F0E2D4] bg-white p-6 shadow-sm">
              <h2 className="font-recoleta text-xl text-[#222021]">How reserving works</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 font-campton text-sm leading-relaxed text-[#5C554E]">
                <li>Reserve below. No card, no payment today.</li>
                <li>We confirm the licensed kitchen and cook date.</li>
                <li>You get the date plus a payment link for the $45 founding price.</li>
                <li>Date does not work? Pass with no charge, and the pack goes to the waitlist.</li>
              </ol>
              <p className="mt-3 font-campton text-sm text-[#5C554E]">
                After the founding round, meals are priced individually.
              </p>
            </div>
          </div>
          <Suspense fallback={<p className="font-campton text-sm text-[#8A8078]">Loading…</p>}>
            <ReserveForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
