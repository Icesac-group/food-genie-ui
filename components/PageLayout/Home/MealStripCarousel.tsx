"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ALL_MEAL_DISHES } from "@/lib/meal-images";

/**
 * Main-page meal strip for the waitlist landing (nedu, Jan 1 2027): the div
 * shows 4-6 dishes at once on desktop/tablet and slides left continuously
 * in a seamless infinite loop — the dish list is duplicated, and when the
 * scroll position reaches the start of the second copy it wraps back by
 * exactly one set width, so it never visibly jumps back to the start.
 * Pauses on hover, focus or touch, and never auto-slides for
 * reduced-motion visitors. Manual swipe/scroll and prev/next buttons
 * always work and wrap the same invisible way. Cards are large and
 * contained inside the full-width white band on the waitlist page, which
 * runs edge to edge behind the carousel area only.
 */
const SLIDE_SPEED_PX_PER_SECOND = 45;

export default function MealStripCarousel() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  // Auto-slide holds off briefly after any manual interaction so the
  // visitor's own scroll/button animation is never fought.
  const manualHoldUntilRef = useRef(0);

  // Width of one full set of dishes: the offset where the duplicated
  // second copy begins. Wrapping by exactly this amount is invisible
  // because the copy is identical.
  const setWidth = (el: HTMLDivElement) => {
    const secondCopyStart = el.querySelector<HTMLElement>(
      '[data-meal-card][data-copy="1"]'
    );
    return secondCopyStart ? secondCopyStart.offsetLeft : 0;
  };

  const wrapIfNeeded = (el: HTMLDivElement) => {
    const width = setWidth(el);
    if (width > 0 && el.scrollLeft >= width) {
      el.scrollLeft -= width;
    }
  };

  const scrollByCard = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el || typeof el.scrollBy !== "function") return;
    manualHoldUntilRef.current = Date.now() + 3000;
    const card = el.querySelector<HTMLElement>("[data-meal-card]");
    const step = card ? card.offsetWidth + 20 : el.clientWidth / 2;
    if (direction === -1 && el.scrollLeft < step) {
      // Jump invisibly into the duplicated copy first, then slide back,
      // so "previous" also loops seamlessly instead of hitting a wall.
      const width = setWidth(el);
      if (width > 0) el.scrollLeft += width;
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
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const el = trackRef.current;
      const elapsed = Math.min(now - last, 100);
      last = now;
      if (el && Date.now() >= manualHoldUntilRef.current) {
        el.scrollLeft += (SLIDE_SPEED_PX_PER_SECOND * elapsed) / 1000;
        wrapIfNeeded(el);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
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
      onTouchEnd={() => {
        manualHoldUntilRef.current = Date.now() + 3000;
        setPaused(false);
      }}
    >
      <div
        ref={trackRef}
        role="group"
        aria-label="FoodGenie meals carousel"
        data-testid="meal-strip-carousel"
        onScroll={(e) => wrapIfNeeded(e.currentTarget)}
        onWheel={() => {
          manualHoldUntilRef.current = Date.now() + 3000;
        }}
        className="flex gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[0, 1].map((copy) =>
          ALL_MEAL_DISHES.map((dish) => (
            <figure
              key={`${copy}-${dish.title}`}
              data-meal-card
              data-copy={copy}
              aria-hidden={copy === 1 || undefined}
              className="w-[72%] shrink-0 sm:w-[47%] md:w-[32%] lg:w-[24%] xl:w-[19%]"
            >
              <div className="relative aspect-[5/4] overflow-hidden rounded-3xl bg-[#FFF8EF] shadow-sm">
                <Image
                  src={dish.image.src}
                  alt={copy === 1 ? "" : dish.image.alt}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 72vw, (max-width: 768px) 47vw, (max-width: 1024px) 32vw, (max-width: 1280px) 24vw, 260px"
                />
              </div>
              <figcaption className="mt-3 text-center font-recoleta text-lg text-[#222021]">
                {dish.title}
              </figcaption>
            </figure>
          ))
        )}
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
