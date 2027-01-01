"use client";
import React, { useEffect, useState } from "react";
import { Plus, Minus } from "lucide-react";
import { getFaqs, type FaqByCategory } from "@/lib/api/faq";

type LoadState = "loading" | "ready" | "error";

const FAQ = () => {
  const [faqData, setFaqData] = useState<FaqByCategory>({});
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [openQuestion, setOpenQuestion] = useState<number | null>(0);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    getFaqs()
      .then((data) => {
        if (cancelled) return;
        setFaqData(data);
        setActiveCategory(Object.keys(data)[0] ?? null);
        setOpenQuestion(0);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  const categories = Object.keys(faqData);
  const activeFaqs = activeCategory ? (faqData[activeCategory] ?? []) : [];

  const toggleQuestion = (index: number) => {
    setOpenQuestion(openQuestion === index ? null : index);
  };

  return (
    <section className="w-full bg-[#FFF9F0] py-12 md:py-20">
      <div className="container mx-auto px-5 md:px-[97px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
          <div className="lg:col-span-4">
            <div className="mb-8">
              <h3 className="font-calligraffitti text-[#FF7C36] text-2xl md:text-3xl mb-2">
                Got Questions?
              </h3>
              <h2 className="font-recoleta text-[#222021] text-3xl md:text-[42px] font-normal leading-tight">
                We&apos;ve Got Answers
              </h2>
            </div>
            {loadState === "ready" && categories.length > 0 && (
              <div className="space-y-3">
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => {
                      setActiveCategory(category);
                      setOpenQuestion(null);
                    }}
                    className={`relative w-full text-left py-3 font-campton text-base transition-all flex items-center gap-3 cursor-pointer active:scale-95 ${
                      activeCategory === category
                        ? "text-[#222021] font-medium"
                        : "text-[#B8B8B8] hover:text-[#222021]"
                    }`}
                  >
                    <span
                      className={`w-6 h-2 rounded-full  ${
                        activeCategory === category
                          ? "bg-[#FF7C36]"
                          : "bg-transparent"
                      }`}
                    />
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activeCategory === category
                            ? "bg-transparent"
                            : "bg-[#FF7C3680]"
                        }`}
                      />
                      {category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8">
            {loadState === "loading" && (
              <div
                className="space-y-4"
                aria-busy="true"
                aria-label="Loading frequently asked questions"
              >
                {[...Array(4)].map((_, index) => (
                  <div
                    key={index}
                    className="bg-[#FF7C361A] rounded-lg border border-transparent h-[60px] animate-pulse"
                  />
                ))}
              </div>
            )}

            {loadState === "error" && (
              <div className="bg-[#FF7C361A] rounded-lg border border-transparent px-6 md:px-8 py-6 md:py-8">
                <p className="font-campton text-[#222021] text-base md:text-lg font-medium mb-2">
                  We couldn&apos;t load our FAQs right now.
                </p>
                <p className="font-campton text-[#9B9B9B] text-sm md:text-base leading-relaxed mb-4">
                  Please try again in a moment, or contact us and we&apos;ll be
                  happy to help.
                </p>
                <button
                  onClick={() => setReloadCount((count) => count + 1)}
                  className="font-campton text-base font-medium text-[#FF7C36] cursor-pointer active:scale-95 transition-transform"
                >
                  Try again
                </button>
              </div>
            )}

            {loadState === "ready" && categories.length === 0 && (
              <div className="bg-[#FF7C361A] rounded-lg border border-transparent px-6 md:px-8 py-6 md:py-8">
                <p className="font-campton text-[#9B9B9B] text-sm md:text-base leading-relaxed">
                  No frequently asked questions are available yet. Please
                  contact us if you need a hand with anything.
                </p>
              </div>
            )}

            {loadState === "ready" && categories.length > 0 && (
              <div className="space-y-4">
                {activeFaqs.map((faq, index) => (
                  <div
                    key={faq._id ?? `${activeCategory}-${index}`}
                    className={`bg-[#FF7C361A] rounded-lg transition-all ${
                      openQuestion === index
                        ? "border border-[#FF7C36] bg-[#FFEBC233]"
                        : "border border-transparent"
                    }`}
                  >
                    <button
                      onClick={() => toggleQuestion(index)}
                      className="w-full h-[60px] flex items-center justify-between px-6 md:px-8 py-5 md:py-6 text-left cursor-pointer active:scale-[0.99] transition-transform"
                    >
                      <h3 className="font-campton text-[#222021] text-base md:text-lg font-medium pr-4">
                        {faq.question}
                      </h3>
                      <div className="flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center bg-[#FF7C36] text-white">
                        {openQuestion === index ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </div>
                    </button>

                    {openQuestion === index && (
                      <div className="px-6 md:px-8 pb-6 md:pb-8">
                        <p className="font-campton text-[#9B9B9B] text-sm md:text-base leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQ;
