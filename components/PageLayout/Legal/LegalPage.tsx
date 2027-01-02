import React from "react";
export default function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: { heading: string; body: string[] }[] }) {
  return (
    <section className="w-full bg-white py-16 md:py-24">
      <div className="container mx-auto px-5 md:px-[97px] max-w-4xl">
        <p className="font-calligraffitti text-[#FF7C36] text-lg mb-2">FoodGenie</p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-5xl mb-4">{title}</h1>
        <p className="font-campton text-[#6B6B6B] text-sm md:text-base mb-2">{intro}</p>
        <p className="font-campton text-[#9B9B9B] text-xs mb-10">Effective January 2027. Plain-language template, pending legal review before launch.</p>
        <div className="space-y-8">
          {sections.map((s) => (
            <div key={s.heading}>
              <h2 className="font-recoleta text-[#222021] text-xl md:text-2xl mb-3">{s.heading}</h2>
              {s.body.map((p, i) => <p key={i} className="font-campton text-[#6B6B6B] text-sm md:text-base leading-relaxed mb-3">{p}</p>)}
            </div>
          ))}
        </div>
        <p className="font-campton text-[#6B6B6B] text-sm mt-12">Questions? Email <a className="text-[#FF7C36] underline" href="mailto:order@foodgeniemeals.ca">order@foodgeniemeals.ca</a>.</p>
      </div>
    </section>
  );
}
