"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ALL_MEAL_DISHES } from "@/lib/meal-images";

/**
 * Main-page meal strip for the waitlist landing (nedu, Jan 1 2027): the div
 * shows 4-6 dishes at once on desktop/tablet and auto-scrolls sideways to
 * reveal the hidden meals, looping back to the start. Pauses on hover,
 * focus or touch, and never auto-scrolls for reduced-motion visitors.
 * Manual swipe/scroll and prev/next buttons always work.
 */
export default function MealStripCarousel() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  const scrollByCard = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el || typeof el.scrollBy !== "function") return;
    const card = el.querySelector<HTMLElement>("[data-meal-card]");
    const step = card ? card.offsetWidth + 16 : el.clientWidth / 2;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (direction === 1 && el.scrollLeft >= maxScroll - 8) {
      el.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = setInterval(() => scrollByCard(1), 2600);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        role="group"
        aria-label="FoodGenie meals carousel"
        data-testid="meal-strip-carousel"
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ALL_MEAL_DISHES.map((dish) => (
          <figure
            key={dish.title}
            data-meal-card
            className="w-[42%] shrink-0 snap-start sm:w-[31%] md:w-[23.5%] lg:w-[18.8%] xl:w-[15.8%]"
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black/10 shadow-sm">
              <Image
                src={dish.image.src}
                alt={dish.image.alt}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 42vw, (max-width: 1024px) 24vw, 200px"
              />
            </div>
            <figcaption className="mt-2 text-center font-recoleta text-base text-[#222021]">
              {dish.title}
            </figcaption>
          </figure>
        ))}
      </div>

      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="Previous meals"
        className="absolute -left-2 top-[38%] flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#222021] shadow hover:bg-white"
        style={{ minHeight: 0 }}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="Next meals"
        className="absolute -right-2 top-[38%] flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#222021] shadow hover:bg-white"
        style={{ minHeight: 0 }}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
