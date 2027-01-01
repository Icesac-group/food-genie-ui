"use client";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import { images } from "@/public/images/images";
import { getTestimonials, type Testimonial } from "@/lib/api/testimonials";

type LoadState = "loading" | "ready" | "error";

const authorFor = (testimonial: Testimonial) =>
  [testimonial.name, testimonial.role, testimonial.location]
    .filter(Boolean)
    .join(", ");

const Quote = ({
  testimonial,
  quoteClassName = "font-campton text-white text-xs sm:text-sm lg:text-base leading-relaxed mb-2",
}: {
  testimonial: Testimonial;
  quoteClassName?: string;
}) => (
  <>
    <p className={quoteClassName}>
      {testimonial.content}
    </p>
    <p className="font-campton text-white/80 text-xs italic">
      -{authorFor(testimonial)}-
    </p>
  </>
);

const TestimonialsBanner = () => {
  const { FoodMenu } = images();
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  useEffect(() => {
    let cancelled = false;
    getTestimonials()
      .then((data) => {
        if (cancelled) return;
        setTestimonials(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // No real testimonials to show: hide the banner rather than fill it with
  // placeholder quotes.
  if (loadState === "error" || (loadState === "ready" && testimonials.length === 0)) {
    return null;
  }

  const [first, second, third, fourth, fifth] = testimonials;

  return (
    <section className="w-full relative min-h-[200px] md:min-h-[200px] lg:min-h-[248px] overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src={FoodMenu}
          alt="Nigerian Food"
          fill
          className="object-cover"
        />
        {/* Gradient overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(259.68deg, rgba(151, 151, 151, 0.225413) -64.02%, rgba(74, 74, 74, 0.365347) 27.86%, rgba(0, 0, 0, 0.5) 66.86%)",
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 h-full flex flex-col justify-between py-8 sm:py-12 md:py-16 lg:py-20 px-4 sm:px-6 md:px-12 lg:px-[97px]">
        {loadState === "loading" ? (
          <div
            className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 mb-6 lg:mb-8"
            aria-busy="true"
            aria-label="Loading testimonials"
          >
            {[...Array(3)].map((_, index) => (
              <div key={index} className="animate-pulse">
                <div className="h-4 rounded bg-white/40 mb-3" />
                <div className="h-4 rounded bg-white/40 mb-3 w-5/6" />
                <div className="h-4 rounded bg-white/40 w-2/3" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Top Testimonials - Hidden on mobile */}
            <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 mb-6 lg:mb-8">
              {/* Top Left */}
              <div className="lg:col-span-1">
                {first && <Quote testimonial={first} quoteClassName="font-campton text-white text-xs lg:text-sm xl:text-base leading-relaxed mb-2" />}
              </div>

              {/* Top Center */}
              <div className="lg:col-span-1 lg:mt-8 xl:mt-20">
                {second && <Quote testimonial={second} quoteClassName="font-campton text-white text-xs lg:text-sm xl:text-base leading-relaxed mb-2" />}
              </div>

              {/* Top Right */}
              <div className="hidden lg:block lg:col-span-1">
                {third && <Quote testimonial={third} quoteClassName="font-campton text-white text-xs lg:text-sm xl:text-base leading-relaxed mb-2" />}
              </div>
            </div>

            {/* Bottom Testimonials */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mt-6 lg:mt-8">
              {/* Bottom Left */}
              <div className=" md:max-w-sm lg:max-w-md">
                {fourth && <Quote testimonial={fourth} />}
              </div>

              {/* Bottom Right */}
              <div className="md:ml-auto md:max-w-sm lg:max-w-md">
                {fifth && <Quote testimonial={fifth} />}
              </div>
            </div>

            {/* Mobile Only Testimonial - top row is hidden on mobile */}
            {first && (
              <div className="md:hidden mt-4">
                <Quote testimonial={first} />
              </div>
            )}
          </>
        )}

        {/* Main Heading - Centered */}
        <div className="text-center mb-2 mt-5">
          <h2 className="font-recoleta text-white text-3xl md:text-5xl lg:text-6xl font-normal leading-tight">
            Bringing Authentic Nigerian Flavors Straight to Your Table.
          </h2>
        </div>
      </div>
    </section>
  );
};

export default TestimonialsBanner;
