import Link from "next/link";
import { prelaunchCtaHref } from "@/lib/prelaunch-cta";
export const metadata = { title: "How It Works | FoodGenie" };
const steps = [
  { n: "1", t: "Build Your Week", d: "Choose a minimum of 3 meals for the week before the Thursday cutoff." },
  { n: "2", t: "We Cook Fresh", d: "Meals are prepared fresh twice a week, home-style, from scratch." },
  { n: "3", t: "Delivered to You", d: "Our own drivers deliver on scheduled days. We text and email you when your order is on its way." },
  { n: "4", t: "Heat and Enjoy", d: "Refrigerate on arrival, reheat thoroughly, and taste home without the cooking." },
];
export default function page() {
  return (
    <section className="w-full bg-white py-16 md:py-24"><div className="container mx-auto px-5 md:px-[97px]">
      <p className="font-calligraffitti text-[#FF7C36] text-lg text-center mb-2">Simple, Fresh, Home-Style</p>
      <h1 className="font-recoleta text-[#222021] text-3xl md:text-5xl text-center mb-12">How It Works</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {steps.map((s) => (<div key={s.n} className="bg-[#FFEBC233] rounded-2xl p-6 text-center"><div className="w-11 h-11 mx-auto rounded-full bg-[#FF7C36] text-white font-recoleta text-xl flex items-center justify-center mb-4">{s.n}</div><h2 className="font-recoleta text-[#222021] text-xl mb-2">{s.t}</h2><p className="font-campton text-[#6B6B6B] text-sm leading-relaxed">{s.d}</p></div>))}
      </div>
      <div className="text-center"><Link href={prelaunchCtaHref("/subscribe")} className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton px-8 py-4 rounded-lg inline-block">Build Your Week</Link></div>
    </div></section>
  );
}
