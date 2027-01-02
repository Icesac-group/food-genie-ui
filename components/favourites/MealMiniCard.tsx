"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { images } from "@/public/images/images";
import { Meal } from "@/lib/data/mealsData";
import { reasonLabel } from "@/lib/api/favourites";
import { MealPrice, SpecialBadge } from "@/components/PageLayout/WeeklyMenu/SpecialBadge";
import FavouriteButton from "./FavouriteButton";

/** Compact meal card shared by Picked for you and the favourites page. */
export default function MealMiniCard({
  meal,
  reasons = [],
  footer,
}: {
  meal: Meal;
  reasons?: string[];
  footer?: React.ReactNode;
}) {
  const { FoodMenu } = images();
  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-lg bg-white shadow-lg transition-shadow hover:shadow-xl">
      <div className="flex h-full flex-col p-4">
        <div className="relative mb-2 h-40 w-full overflow-hidden rounded-lg">
          <Image
            src={meal.image?.startsWith("https://") ? meal.image : FoodMenu}
            alt={meal.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {meal.special && (
            <SpecialBadge meal={meal} className="absolute left-2 top-2" />
          )}
          <FavouriteButton
            mealId={meal._id}
            mealName={meal.name}
            className="absolute right-2 top-2"
          />
        </div>
        <Link href={`/meals/${meal._id}`} className="hover:text-[#FF7C36]">
          <h3 className="line-clamp-1 font-recoleta text-base font-medium text-[#222021]">
            {meal.name}
          </h3>
        </Link>
        <p className="mb-2 font-campton text-sm text-[#4A4A4A]">
          <MealPrice meal={meal} />
        </p>
        {reasons.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Why this meal was picked for you">
            {reasons.map((reason) => (
              <span
                key={reason}
                className="rounded-full border border-[#FFE5B4] bg-[#FFF9F0] px-2.5 py-0.5 font-campton text-xs font-medium text-[#C24E12]"
              >
                {reasonLabel(reason)}
              </span>
            ))}
          </div>
        )}
        <p className="mt-auto line-clamp-2 font-campton text-sm leading-relaxed text-[#868686]">
          {meal.description}
        </p>
        {footer}
      </div>
    </div>
  );
}
