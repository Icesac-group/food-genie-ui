"use client";
import React from "react";

/**
 * Allergen display for meal detail/card/modal. The list only renders when
 * the API provides allergens for the meal; the cross-contact line always
 * shows in detail views so absence of a list is never read as allergen-free.
 */
export const CROSS_CONTACT_NOTE =
  "Prepared in a kitchen that handles common allergens, so cross-contact is possible. Tell us about any allergies before ordering and we will do our best to help.";

export function MealAllergens({
  allergens,
  ingredients,
  compact = false,
}: {
  allergens?: string[];
  ingredients?: string[];
  compact?: boolean;
}) {
  const hasAllergens = !!allergens && allergens.length > 0;
  const hasIngredients = !!ingredients && ingredients.length > 0;

  if (compact) {
    if (!hasAllergens) return null;
    return (
      <p className="font-campton text-[#B45309] text-xs font-medium mt-1">
        Contains: {allergens!.join(", ")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {hasIngredients && (
        <div>
          <h3 className="font-campton text-[#222021] text-sm font-semibold mb-2">
            Ingredients
          </h3>
          <div className="flex flex-wrap gap-2">
            {ingredients!.map((ingredient, idx) => (
              <span
                key={idx}
                className="px-3 py-1 bg-[#FFF9F0] text-[#FF7C36] rounded-full font-campton text-xs font-medium border border-[#FFE5B4]"
              >
                {ingredient}
              </span>
            ))}
          </div>
        </div>
      )}
      {hasAllergens && (
        <div>
          <h3 className="font-campton text-[#222021] text-sm font-semibold mb-2">
            Allergens
          </h3>
          <div className="flex flex-wrap gap-2">
            {allergens!.map((allergen, idx) => (
              <span
                key={idx}
                className="px-3 py-1 bg-[#FEF3C7] text-[#92400E] rounded-full font-campton text-xs font-medium border border-[#FDE68A]"
              >
                {allergen}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className="font-campton text-[#868686] text-xs leading-relaxed">
        {CROSS_CONTACT_NOTE}
      </p>
    </div>
  );
}

export default MealAllergens;
