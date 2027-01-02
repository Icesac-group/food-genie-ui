"use client";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { images } from "@/public/images/images";
import { getMeals } from "@/lib/data/mealsData";

interface Slide {
  title: string;
  image: any;
}

// Dishes from the original launch popup, in popup order. Real meals from the
// backend (GET /meals) replace these as soon as they load, matched by name
// first so ewedu/okpa/beans and yam/bitterleaf lead when they exist there.
// Fallback photos are the site's existing food images, not dish-specific
// shots; swap in real dish photos when the menu is published.
const POPUP_DISHES = ["Ewedu Soup", "Okpa", "Beans and Yam", "Bitterleaf Soup"];
const MATCH_KEYWORDS = ["ewedu", "okpa", "beans", "bitterleaf", "bitter leaf", "egusi", "jollof", "afang"];

/** Meal carousel mirroring the original launch popup. */
export default function MealCarousel() {
  const { FoodMenu, buildMenuImg, choosePlanImg, cookDeliverImg } = images();
  const fallbackImages = [FoodMenu, buildMenuImg, choosePlanImg, cookDeliverImg];
  const [slides, setSlides] = useState<Slide[]>(
    POPUP_DISHES.map((title, i) => ({ title, image: fallbackImages[i % fallbackImages.length] }))
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMeals()
      .then((meals) => {
        if (cancelled || meals.length === 0) return;
        const rank = (name: string) => {
          const lower = name.toLowerCase();
          const at = MATCH_KEYWORDS.findIndex((k) => lower.includes(k));
          return at === -1 ? MATCH_KEYWORDS.length : at;
        };
        const real = [...meals]
          .filter((m) => m.name.trim())
          .sort((a, b) => rank(a.name) - rank(b.name))
          .slice(0, 6)
          .map((m, i) => ({
            title: m.name,
            image: m.image?.startsWith("https://")
              ? m.image
              : fallbackImages[i % fallbackImages.length],
          }));
        if (real.length > 0) {
          setSlides(real);
          setIndex(0);
        }
      })
      .catch(() => {
        // Backend not up yet (pre-launch): keep the popup dishes.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (typeof window !== "undefined" && typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer.current = setInterval(
      () => setIndex((i) => (i + 1) % slides.length),
      4000
    );
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [paused, slides.length]);

  const go = (next: number) =>
    setIndex(((next % slides.length) + slides.length) % slides.length);
  const current = slides[Math.min(index, slides.length - 1)];

  return (
    <div
      className="relative w-full max-w-md mx-auto lg:mx-0"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-3xl shadow-2xl aspect-[4/3] bg-black/30">
        <Image
          key={current.title}
          src={current.image}
          alt={`${current.title} — a FoodGenie Nigerian meal`}
          fill
          className="object-cover"
          sizes="(max-width: 1024px) 90vw, 448px"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-5 pb-4 pt-12">
          <p className="font-calligraffitti text-[#FF7C36] text-lg leading-none">On the menu</p>
          <p className="font-recoleta text-white text-2xl" aria-live="polite">
            {current.title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label="Previous meal"
          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#222021] flex items-center justify-center cursor-pointer"
          style={{ minHeight: 0 }}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label="Next meal"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#222021] flex items-center justify-center cursor-pointer"
          style={{ minHeight: 0 }}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2" role="group" aria-label="Meal carousel">
        {slides.map((slide, i) => (
          <button
            key={`${slide.title}-${i}`}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show ${slide.title}`}
            aria-current={i === index ? "true" : undefined}
            className={`rounded-full transition-all cursor-pointer ${
              i === index ? "bg-[#FF7C36] w-6" : "bg-white/60 hover:bg-white w-2.5"
            }`}
            style={{ height: 10, minHeight: 0, padding: 0, border: 0 }}
          />
        ))}
      </div>
    </div>
  );
}
