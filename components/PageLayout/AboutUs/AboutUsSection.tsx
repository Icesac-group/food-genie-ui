"use client";
import { prelaunchCtaHref } from "@/lib/prelaunch-cta";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { images } from "@/public/images/images";
import { Check, Clock, Users, Heart } from "lucide-react";

const pillars = [
  { icon: Clock, title: "Convenience", text: "We remove the friction of cooking. Choose your meals, we cook fresh and deliver on a reliable schedule, twice a week." },
  { icon: Users, title: "Community", text: "Built for us, by us. FoodGenie grows through the churches, WhatsApp groups and neighbourhoods Nigerians in Toronto already belong to." },
  { icon: Heart, title: "Culture", text: "Jollof, egusi, suya, pepper soup, made the home-style way. Not a watered-down version, the real thing." },
];
const promise = [
  "Authentic Nigerian recipes, cooked from scratch",
  "Fresh preparation twice a week, never sitting around",
  "Minimum of 3 meals a week, so your week is covered",
  "Transparent pricing, no hidden fees",
];

export default function AboutUsSection() {
  const { FoodMenu, cookDeliverImg, buildMenuImg } = images();
  return (
    <section className="w-full bg-white">
      <div className="relative w-full overflow-hidden">
        <div className="absolute inset-0"><Image src={FoodMenu} alt="Nigerian meals" fill className="object-cover" priority /><div className="absolute inset-0 bg-black/55" /></div>
        <div className="relative z-10 container mx-auto px-5 md:px-[97px] py-20 md:py-28 text-center">
          <p className="font-calligraffitti text-[#FFB27A] text-lg md:text-xl mb-2">Built for Us, By Us!</p>
          <h1 className="font-recoleta text-white text-3xl md:text-5xl lg:text-6xl leading-tight mb-4">Bringing home-style Nigerian meals to busy professionals in Toronto</h1>
          <p className="font-campton text-white/85 text-sm md:text-base max-w-2xl mx-auto">Fresh, authentic meals delivered to your door every week, so a busy schedule never means missing the food that feels like home.</p>
        </div>
      </div>
      <div id="our-story" className="container mx-auto px-5 md:px-[97px] py-16 md:py-24 scroll-mt-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <div>
            <p className="font-calligraffitti text-[#FF7C36] text-base md:text-lg">Our Story</p>
            <h2 className="font-recoleta text-[#222021] text-2xl md:text-[34px] mb-4">Too busy to cook. Too far from home.</h2>
            <div className="space-y-4 font-campton text-[#6B6B6B] text-sm md:text-base leading-relaxed">
              <p>FoodGenie was born from a simple idea: nobody should miss out on the food that feels like home just because life gets busy.</p>
              <p>Between work, commute and everything else, weekday cooking is nearly impossible for many Nigerians in Toronto. Delivery apps fill the gap, but a single Nigerian meal there can cost $25 to $35, and the options are limited. A jollof here, a pepper soup there, not a full home-style experience.</p>
              <p>So we built FoodGenie. Choose a minimum of 3 meals a week, we prepare them fresh twice a week, and deliver on a reliable schedule. Restaurant-quality comfort, zero effort, made the way it should taste.</p>
            </div>
          </div>
          <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden shadow-xl"><Image src={buildMenuImg} alt="Choosing Nigerian meals for the week" fill className="object-cover" /></div>
        </div>
      </div>
      <div className="bg-[#FFEBC233] py-16 md:py-20">
        <div className="container mx-auto px-5 md:px-[97px]">
          <h2 className="font-recoleta text-[#222021] text-2xl md:text-[34px] text-center mb-10">Convenience. Community. Culture.</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map(({ icon: Icon, title, text }) => (
              <div key={title} className="bg-white rounded-2xl p-6 shadow-sm">
                <div className="w-11 h-11 rounded-full bg-[#FF7C36]/10 flex items-center justify-center mb-4"><Icon className="w-5 h-5 text-[#FF7C36]" /></div>
                <h3 className="font-recoleta text-[#222021] text-xl mb-2">{title}</h3>
                <p className="font-campton text-[#6B6B6B] text-sm leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="container mx-auto px-5 md:px-[97px] py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden shadow-xl order-2 lg:order-1"><Image src={cookDeliverImg} alt="Fresh meals being prepared for delivery" fill className="object-cover" /></div>
          <div className="order-1 lg:order-2">
            <p className="font-calligraffitti text-[#FF7C36] text-base md:text-lg">Our Promise</p>
            <h2 className="font-recoleta text-[#222021] text-2xl md:text-[34px] mb-6">Comfort, identity, and belonging, delivered</h2>
            <ul className="space-y-4 mb-8">
              {promise.map((item) => (
                <li key={item} className="flex items-start gap-3"><Check className="w-4 h-4 text-[#FF7C36] flex-shrink-0 mt-1" /><span className="font-campton text-[#6B6B6B] text-sm md:text-base">{item}</span></li>
              ))}
            </ul>
            <p className="font-campton text-[#6B6B6B] text-sm md:text-base mb-6">Ready to taste home? Build your week and let us handle the cooking.</p>
            <div className="flex flex-wrap gap-4">
              <Link href={prelaunchCtaHref("/subscribe")} className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton px-8 py-4 rounded-lg">Build Your Week</Link>
              <Link href="/meals" className="border-2 border-[#FF7C36] text-[#FF7C36] hover:bg-[#FF7C36] hover:text-white font-campton px-8 py-4 rounded-lg">Browse Full Menu</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
