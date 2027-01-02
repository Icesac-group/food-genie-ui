"use client";
import React, { useEffect, useState } from "react";
import { getCurrentWeeklyMenu, Meal } from "@/lib/data/mealsData";
import { MealPrice, SpecialBadge } from "@/components/PageLayout/WeeklyMenu/SpecialBadge";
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

  // Meals come from the published weekly menu (GET /weekly-menu/current),
  // specials merged in; static titles are only a pre-load placeholder.
  const [menuTitle, setMenuTitle] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<{ title: string; image: any; meal?: Meal }[]>([
    { title: "Jollof Rice with Grilled Chicken", image: FoodMenu },
    { title: "Egusi Soup with Pounded Yam", image: FoodMenu },
    { title: "Afang Soup with Fufu", image: FoodMenu },
  ]);
  useEffect(() => {
    getCurrentWeeklyMenu()
      .then(({ menu, meals }) => {
        if (menu.title) setMenuTitle(menu.title);
        if (meals.length) {
          setMenuItems(
            meals.slice(0, 5).map((m) => ({
              title: m.name,
              // Only https meal images go through next/image; else placeholder.
              image: m.image?.startsWith("https://") ? m.image : FoodMenu,
              meal: m,
            }))
          );
          setCurrentSlide(0);
        }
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

  const renderControls = () => (
    <div
      role="group"
      aria-label="Weekly menu carousel controls"
      className="flex w-full items-center justify-between"
    >
      <div className="flex items-center gap-[10px]">
        {menuItems.map((item, index) => (
          <button
            key={`${item.title}-${index}`}
            type="button"
            onClick={() => goToSlide(index)}
            aria-label={`Show ${item.title}`}
            aria-current={index === currentSlide ? "true" : undefined}
            style={{
              // globals.css gives every button min-height: 2rem (32px),
              // which stretched these 10px indicators into tall capsules.
              // Inline sizes win over that baseline.
              height: 10,
              minHeight: 0,
              maxHeight: 10,
              minWidth: 0,
              padding: 0,
              border: 0,
              fontSize: 0,
              lineHeight: 0,
              appearance: "none",
              ...(index === currentSlide
                ? { backgroundColor: "#FF7C36" }
                : {
                    width: 10,
                    backgroundColor: index === 1 ? "#FFEBC2" : "#D0D0D0",
                  }),
            }}
            className={`h-[10px] min-h-0 shrink-0 appearance-none rounded-full border-0 p-0 text-[0px] leading-none transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2 ${
              index === currentSlide ? "w-[42px] md:w-[58px]" : "w-[10px]"
            }`}
          />
        ))}
      </div>

      <div className="flex items-center gap-[13px]">
        <button
          type="button"
          onClick={prevSlide}
          style={{ height: 34, width: 34, minHeight: 0, minWidth: 0, padding: 0, border: 0, lineHeight: 0, appearance: "none" }}
          className="flex h-[34px] min-h-0 w-[34px] shrink-0 appearance-none items-center justify-center rounded-full border-0 p-0 leading-none bg-[#FF7C36]/10 text-[#FF7C36] transition-colors hover:bg-[#FF7C36]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2"
          aria-label="Previous meal"
        >
          <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={nextSlide}
          style={{ height: 34, width: 34, minHeight: 0, minWidth: 0, padding: 0, border: 0, lineHeight: 0, appearance: "none" }}
          className="flex h-[34px] min-h-0 w-[34px] shrink-0 appearance-none items-center justify-center rounded-full border-0 p-0 leading-none bg-[#FF7C36]/10 text-[#FF7C36] transition-colors hover:bg-[#FF7C36]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2"
          aria-label="Next meal"
        >
          <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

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
                {menuTitle ? `${menuTitle} — ` : ""}
                Choose from a variety of authentic Nigerian dishes. Place a
                one-time order and enjoy the same freshness our subscribers love
              </p>
            </div>

            {/* Current Menu Item */}
            <div>
              <p aria-live="polite" className="font-campton text-[#222021] text-base md:text-lg font-medium">
                {menuItems[currentSlide].title}
              </p>
              {menuItems[currentSlide].meal && (
                <p className="font-campton text-[#FF7C36] text-base md:text-lg font-semibold mt-1 flex items-center gap-3">
                  <MealPrice meal={menuItems[currentSlide].meal!} originalClassName="text-sm md:text-base" />
                  <SpecialBadge meal={menuItems[currentSlide].meal!} />
                </p>
              )}
            </div>

            {/* Browse Button */}
            <Button
              onClick={() => router.push("/meals")}
              className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white text-base font-campton font-medium px-8 py-6 rounded-lg"
            >
              Browse Full Menu
            </Button>

            {/* Carousel controls (Figma): indicators bottom-left,
                circular arrows bottom-right, same row */}
            <div className="hidden lg:block pt-20">{renderControls()}</div>
          </div>

          {/* Right Image */}
          <div className="relative h-[350px] w-full overflow-hidden rounded-2xl shadow-xl md:h-[400px] lg:h-[450px]">
            <Image
              key={menuItems[currentSlide].title}
              src={menuItems[currentSlide].image}
              alt={menuItems[currentSlide].title}
              fill
              className="object-cover transition-opacity duration-500"
              priority
            />
            {menuItems[currentSlide].meal?.special && (
              <SpecialBadge meal={menuItems[currentSlide].meal!} className="absolute top-4 left-4" />
            )}
          </div>

          <div className="mx-auto w-[257px] lg:hidden">{renderControls()}</div>
        </div>
      </div>
    </section>
  );
};

export default WeeklyMenu;
