import AboutUsSection from "@/components/PageLayout/AboutUs/AboutUsSection";
import Testimonials from "@/components/PageLayout/Home/Testimonials";
import React from "react";

export const metadata = { title: "About Us | FoodGenie", description: "FoodGenie brings home-style Nigerian meals to busy professionals in Toronto. Fresh, authentic, delivered twice a week." };

export default function page() {
  return (<div><AboutUsSection /><Testimonials /></div>);
}
