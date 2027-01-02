import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SparkleMark } from "@/components/globals/BrandMarks";
import { mealImageFor } from "@/lib/meal-images";
import { images } from "@/public/images/images";

// Root not-found: rendered (with a true 404 status) for unknown paths on
// both the main and waitlist hosts. Deliberately outside the (web) layout,
// like the coming-soon and first-chop pages, so it carries no main-site
// nav while the site is gated. Home links to "/" because that resolves on
// every host and mode: the waitlist landing on the waitlist host, the
// gate redirect on the gated main host, and /home once launched.
export const metadata: Metadata = {
  title: "Page not found",
  description:
    "This page is not on the FoodGenie menu. Join the waitlist or reserve the First Chop Pack for home-style Nigerian meals in Toronto.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  const { logo } = images();
  const meal = mealImageFor("Jollof Rice");

  return (
    <main className="flex min-h-screen items-center overflow-x-clip bg-[#FFF8EF] px-4 py-10 sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex justify-center lg:justify-start">
          <Image
            src={logo}
            alt="FoodGenie"
            width={255}
            height={241}
            priority
            className="h-auto w-28 sm:w-32"
          />
        </div>

        <div className="mt-8 grid items-center gap-10 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <p className="flex items-center justify-center gap-2 font-calligraffitti text-xl text-[#FF7C36] lg:justify-start">
              <SparkleMark className="h-3.5 w-3.5" />
              FoodGenie said eat properly
              <SparkleMark className="h-3.5 w-3.5" />
            </p>
            <h1 className="mt-3 font-recoleta text-4xl leading-tight text-[#222021] sm:text-5xl">
              Ah ah, this page is not on the menu.
            </h1>
            <p className="mx-auto mt-4 max-w-md font-campton text-base leading-relaxed text-[#5C554E] lg:mx-0">
              404. We checked the pot, the cooler and behind the jollof, and
              whatever you were looking for is not here. No wahala though,
              plenty good food still dey.
            </p>

            <nav
              aria-label="Where to next"
              className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start"
            >
              <a
                href="https://waitlist.foodgeniemeals.ca"
                className="w-full rounded-full bg-[#FF7C36] px-6 py-3 text-center font-campton text-sm font-semibold text-white transition-colors hover:bg-[#FF6B1F] sm:w-auto"
              >
                Join the waitlist
              </a>
              <Link
                href="/first-chop"
                className="w-full rounded-full border border-[#FF7C36]/50 bg-white px-6 py-3 text-center font-campton text-sm font-semibold text-[#222021] transition-colors hover:border-[#FF7C36] hover:text-[#FF7C36] sm:w-auto"
              >
                Reserve the First Chop Pack
              </Link>
              <Link
                href="/"
                className="w-full rounded-full px-6 py-3 text-center font-campton text-sm font-semibold text-[#5C554E] underline underline-offset-4 transition-colors hover:text-[#FF7C36] sm:w-auto"
              >
                Home
              </Link>
            </nav>
          </div>

          {meal ? (
            <figure className="mx-auto w-full max-w-md lg:max-w-none">
              <div className="relative aspect-[5/4] overflow-hidden rounded-3xl bg-white shadow-sm">
                <Image
                  src={meal.src}
                  alt={meal.alt}
                  fill
                  sizes="(max-width: 1024px) 28rem, 32rem"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-center font-campton text-sm text-[#8A8078]">
                Party jollof rice with grilled chicken and plantain. This
                one, we can find.
              </figcaption>
            </figure>
          ) : null}
        </div>
      </div>
    </main>
  );
}
