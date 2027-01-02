"use client";
import React from "react";
import { Sparkles } from "lucide-react";
import type { Meal } from "@/lib/data/mealsData";

/** "Weekly Special" pill shown on meal cards/images when a special applies. */
export function SpecialBadge({ meal, className = "" }: { meal: Pick<Meal, "special">; className?: string }) {
  if (!meal.special) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-[#FF7C36] text-white font-campton text-xs font-semibold px-2.5 py-1 shadow ${className}`}
    >
      <Sparkles className="w-3 h-3" aria-hidden />
      {meal.special.badge}
    </span>
  );
}

/**
 * Effective price, with the regular price struck through when a weekly
 * special applies (meal.price is already the special price; see mealsData).
 */
export function MealPrice({
  meal,
  className = "",
  originalClassName = "",
}: {
  meal: Pick<Meal, "price" | "originalPrice" | "special">;
  className?: string;
  originalClassName?: string;
}) {
  const showOriginal =
    meal.special && meal.originalPrice != null && meal.originalPrice !== meal.price;
  return (
    <span className={`inline-flex items-baseline gap-2 ${className}`}>
      <span>${(meal.price / 100).toFixed(2)}</span>
      {showOriginal && (
        <s className={`text-[#B0B0B0] font-normal ${originalClassName}`}>
          ${((meal.originalPrice as number) / 100).toFixed(2)}
        </s>
      )}
    </span>
  );
}
