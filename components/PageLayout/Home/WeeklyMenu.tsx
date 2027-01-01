"use client";
import React, { useEffect, useState } from "react";
import { getWeeklyMenuMeals } from "@/lib/data/mealsData";
import Image from "next/image";
import { images } from "@/public/images/images";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";

const WeeklyMenu = () => {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);

  // Replace with your actual images
  const { FoodMenu } = images();

  // Titles come from GET /weekly-menu/current; static titles are only a
  // pre-load placeholder until the API responds.
  const [menuItems, setMenuItems] = useState([
    { title: "Jollof Rice with Grilled Chicken", image: FoodMenu },
    { title: "Egusi Soup with Pounded Yam", image: FoodMenu },
    { title: "Afang Soup with Fufu", image: FoodMenu },
  ]);
  useEffect(() => {
    getWeeklyMenuMeals()
      .then((meals) => {
        if (meals.length) setMenuItems(meals.slice(0, 5).map((m) => ({ title: m.name, image: FoodMenu })));
      })
      .catch(() => {});
  }, []);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % menuItems.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + menuItems.length) % menuItems.length);
  };

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  return (
    <section className="w-full bg-[#FFEBC233] py-12 md:py-20">
      <div className="container mx-auto px-5 md:px-[97px]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Left Content */}
          <div className="space-y-6">
            {/* Header */}
            <div>
              <h3 className="font-calligraffitti text-[#FF7C36] text-xl md:text-2xl ">
                Just Want a Taste?
              </h3>
              <h2 className="font-recoleta text-[#222021] text-3xl md:text-4xl lg:text-5xl font-normal leading-tight mb-2">
                On the Menu This Week
              </h2>
              <p className="font-campton text-[#9B9B9B] text-sm md:text-base leading-relaxed max-w-lg">
                Choose from a variety of authentic Nigerian dishes. Place a
                one-time order and enjoy the same freshness our subscribers love
              </p>
            </div>

            {/* Current Menu Item */}
            <div>
              <p aria-live="polite" className="font-campton text-[#222021] text-base md:text-lg font-medium">
                {menuItems[currentSlide].title}
              </p>
            </div>

            {/* Browse Button */}
            <Button
              onClick={() => router.push("/meals")}
              className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white text-base font-campton font-medium px-8 py-6 rounded-lg"
            >
              Browse Full Menu
            </Button>

          </div>

          {/* Right Image + grouped carousel controls */}
          <div className="flex w-full flex-col items-center gap-5">
            <div className="relative h-[350px] w-full overflow-hidden rounded-2xl shadow-xl md:h-[400px] lg:h-[450px]">
              <Image
                key={menuItems[currentSlide].title}
                src={menuItems[currentSlide].image}
                alt={menuItems[currentSlide].title}
                fill
                className="object-cover transition-opacity duration-500"
                priority
              />
            </div>

            <div
              role="group"
              aria-label="Weekly menu carousel controls"
              className="inline-flex items-center gap-2 rounded-full bg-white/90 px-2 py-2 shadow-sm ring-1 ring-black/5 backdrop-blur sm:gap-3 sm:px-3"
            >
              <button
                type="button"
                onClick={prevSlide}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#FF7C36] transition-colors hover:bg-[#FFEBC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2"
                aria-label="Previous meal"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2 px-1">
                {menuItems.map((item, index) => (
                  <button
                    key={`${item.title}-${index}`}
                    type="button"
                    onClick={() => goToSlide(index)}
                    aria-label={`Show ${item.title}`}
                    aria-current={index === currentSlide ? "true" : undefined}
                    className={`h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2 ${
                      index === currentSlide
                        ? "w-8 bg-[#FF7C36]"
                        : "w-2 bg-[#D9D9D9] hover:bg-[#BFBFBF]"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={nextSlide}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#FF7C36] transition-colors hover:bg-[#FFEBC2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2"
                aria-label="Next meal"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WeeklyMenu;
