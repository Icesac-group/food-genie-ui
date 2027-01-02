import Link from "next/link";
export const metadata = { title: "Careers | FoodGenie" };
export default function page() {
  return (
    <section className="w-full bg-white py-16 md:py-24"><div className="container mx-auto px-5 md:px-[97px] max-w-3xl text-center">
      <p className="font-calligraffitti text-[#FF7C36] text-lg mb-2">Join Us</p>
      <h1 className="font-recoleta text-[#222021] text-3xl md:text-5xl mb-4">Careers at FoodGenie</h1>
      <p className="font-campton text-[#6B6B6B] text-sm md:text-base leading-relaxed mb-6">We are a small, community-driven team bringing home-style Nigerian meals to Toronto. We will grow through our kitchen, delivery drivers, and community tastings. No open roles are posted right now, but we would love to hear from cooks, drivers and community hosts who believe in what we are building.</p>
      <p className="font-campton text-[#6B6B6B] text-sm md:text-base mb-8">Introduce yourself at <a className="text-[#FF7C36] underline" href="mailto:order@foodgeniemeals.ca">order@foodgeniemeals.ca</a> with the role you are interested in.</p>
      <Link href="/about-us" className="bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton px-8 py-4 rounded-lg inline-block">Our Story</Link>
    </div></section>
  );
}
