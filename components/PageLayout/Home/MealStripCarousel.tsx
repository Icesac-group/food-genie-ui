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
 * Manual swipe/scroll and prev/next buttons always work. Cards are large
 * and fill the hero width on a white panel that stands out against the
 * cream page background (nedu, Jan 1 2027 evening).
 */
export default function MealStripCarousel() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  const scrollByCard = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el || typeof el.scrollBy !== "function") return;
    const card = el.querySelector<HTMLElement>("[data-meal-card]");
    const step = card ? card.offsetWidth + 20 : el.clientWidth / 2;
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
      className="relative overflow-hidden rounded-[2rem] bg-white p-3 shadow-[0_18px_50px_-24px_rgba(34,32,33,0.35)] ring-1 ring-black/5 sm:p-5"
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
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ALL_MEAL_DISHES.map((dish) => (
          <figure
            key={dish.title}
            data-meal-card
            className="w-[72%] shrink-0 snap-start sm:w-[47%] md:w-[32%] lg:w-[24%] xl:w-[19%]"
          >
            <div className="relative aspect-[5/4] overflow-hidden rounded-3xl bg-[#FFF8EF] shadow-sm">
              <Image
                src={dish.image.src}
                alt={dish.image.alt}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 72vw, (max-width: 768px) 47vw, (max-width: 1024px) 32vw, (max-width: 1280px) 24vw, 260px"
              />
            </div>
            <figcaption className="mt-3 text-center font-recoleta text-lg text-[#222021]">
              {dish.title}
            </figcaption>
          </figure>
        ))}
      </div>

      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="Previous meals"
        className="absolute left-2 top-[42%] flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#222021] shadow hover:bg-white"
        style={{ minHeight: 0 }}
      >
        <ChevronLeft className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="Next meals"
        className="absolute right-2 top-[42%] flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#222021] shadow hover:bg-white"
        style={{ minHeight: 0 }}
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}
