"use client";
import React, { useEffect, useState } from "react";
import { getAuthState } from "@/lib/auth-state";
import { getSuggestions, Suggestion } from "@/lib/api/favourites";
import MealMiniCard from "./MealMiniCard";

/**
 * "Picked for you" suggestions. Signed-in only; renders nothing for guests,
 * when opted out, when there are no suggestions, or when the endpoint is
 * unavailable (404 while the backend ships) — never an error block on home.
 */
export default function PickedForYou({
  limit = 8,
  className = "",
}: {
  limit?: number;
  className?: string;
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);

  useEffect(() => {
    if (!getAuthState()) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    getSuggestions(limit)
      .then((result) => {
        if (!cancelled) setSuggestions(result.optedOut ? [] : result.suggestions);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [limit]);

  if (!suggestions || suggestions.length === 0) return null;

  return (
    <section aria-label="Picked for you" className={`w-full py-12 md:py-16 ${className}`}>
      <div className="container mx-auto px-5 md:px-[97px]">
        <p className="font-calligraffitti text-xl text-[#FF7C36] md:text-2xl">
          Just for you
        </p>
        <h2 className="mb-2 font-recoleta text-3xl font-normal leading-tight text-[#222021] md:text-4xl">
          Picked for you
        </h2>
        <p className="mb-8 max-w-lg font-campton text-sm leading-relaxed text-[#9B9B9B] md:text-base">
          Based on your favourites and the meals you order most.
        </p>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {suggestions.map(({ meal, reasons }) => (
            <MealMiniCard key={meal._id} meal={meal} reasons={reasons} />
          ))}
        </div>
      </div>
    </section>
  );
}
