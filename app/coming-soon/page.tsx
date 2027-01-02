import type { Metadata } from "next";
import { Check, Clock, Heart, Users } from "lucide-react";
import MealStripCarousel from "@/components/PageLayout/Home/MealStripCarousel";
import WaitlistModalButton from "@/components/PageLayout/Home/WaitlistModal";
import FAQ from "@/components/globals/Faq";
import Footer from "@/components/globals/Footer";
import Image from "next/image";
import { SmileMark, SparkleMark } from "@/components/globals/BrandMarks";
import { images } from "@/public/images/images";
import { faqJsonLd, waitlistMetadata } from "@/lib/seo";

// Indexable pre-launch (approved Jan 1 2027): canonical points at the
// waitlist subdomain even when reached via /coming-soon on the main domain,
// so only the waitlist landing enters the index, never the gated main site.
export const metadata: Metadata = waitlistMetadata();

// Same four steps as the main site's How It Works page, carried onto the
// waitlist landing so visitors can understand the service before launch.
const steps = [
  {
    n: "1",
    t: "Build Your Week",
    d: "Choose 3, 5 or 8 meals from the weekly menu before the Thursday 11:59pm Toronto cutoff. Ewedu, okpa, beans and yam, bitterleaf, jollof, egusi and more rotate through the menu.",
  },
  {
    n: "2",
    t: "We Cook Fresh",
    d: "Meals are prepared fresh twice a week, home-style, from scratch. Never sitting around, never a watered-down version.",
  },
  {
    n: "3",
    t: "Delivered to You",
    d: "Our own drivers deliver Monday and Thursday, split across the week or all on one day if you prefer. We text and email you when your order is on its way.",
  },
  {
    n: "4",
    t: "Heat and Enjoy",
    d: "Refrigerate on arrival, reheat thoroughly, and taste home without the cooking. Skip, pause or cancel anytime before the cutoff.",
  },
];

// Same pillars as the About Us page.
const pillars = [
  {
    icon: Clock,
    title: "Convenience",
    text: "We remove the friction of cooking. Choose your meals, we cook fresh and deliver on a reliable schedule, twice a week.",
  },
  {
    icon: Users,
    title: "Community",
    text: "Built for us, by us. FoodGenie grows through the churches, WhatsApp groups and neighbourhoods Nigerians in Toronto already belong to.",
  },
  {
    icon: Heart,
    title: "Culture",
    text: "Jollof, egusi, suya, pepper soup, made the home-style way. Not a watered-down version, the real thing.",
  },
];

const promise = [
  "Authentic Nigerian recipes, cooked from scratch",
  "Fresh preparation twice a week, never sitting around",
  "Minimum of 3 meals a week, so your week is covered",
  "Each meal priced individually, no hidden fees",
];

const anchors = [
  { href: "#what-is-foodgenie", label: "What is FoodGenie?" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#our-story", label: "Our Story" },
  { href: "#faqs", label: "FAQs" },
];

/**
 * Public pre-launch landing, served on waitlist.foodgeniemeals.ca (middleware
 * rewrites that host here) and at /coming-soon on the main domain.
 * Deliberately outside the (web) layout: no main-site nav while gated.
 * The meal strip carousel lives on this page (4-6 dishes visible,
 * auto-scrolling to reveal the rest); every Join the waitlist button opens
 * the waitlist form in a popup modal overlay. Below the hero it carries
 * the main site's explanation content — what FoodGenie is, How It Works,
 * Our Story, the exact FAQ div from the main site, and the main footer.
 */
export default function ComingSoonPage() {
  const { logo } = images();
  return (
    <main className="min-h-screen overflow-x-clip bg-[#FFF8EF]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }}
      />
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-8">
        {/* Real stacked logo: sparkle o's, sparkle i, smile-with-tongue */}
        <div className="flex justify-center">
          <Image
            src={logo}
            alt="FoodGenie"
            width={255}
            height={241}
            priority
            className="h-auto w-32 sm:w-40"
          />
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-center font-campton text-sm font-semibold uppercase tracking-wide text-[#FF7C36]">
          <SparkleMark className="h-3.5 w-3.5" />
          Launching this spring in Toronto
          <SparkleMark className="h-3.5 w-3.5" />
        </p>
        <h1 className="mt-3 text-center font-recoleta text-4xl leading-tight text-[#222021] sm:text-5xl">
          Home-style Nigerian meals,
          <br />
          without the weekday cooking.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-center font-campton text-base text-[#5C554E]">
          Fresh, authentic Nigerian meals delivered twice a week for busy
          professionals. Join the waitlist and we will email you first when
          founding spots open.
        </p>

        <nav
          aria-label="On this page"
          className="mt-8 flex flex-wrap items-center justify-center gap-2"
        >
          {anchors.map((a) => (
            <a
              key={a.href}
              href={a.href}
              className="rounded-full border border-[#FF7C36]/40 bg-white px-4 py-2 font-campton text-sm font-medium text-[#222021] transition-colors hover:border-[#FF7C36] hover:text-[#FF7C36]"
            >
              {a.label}
            </a>
          ))}
        </nav>

      </div>

      {/* Meal strip: white band edge to edge behind the carousel area only;
          the section below returns to the orangey cream background */}
      <div id="join" className="mt-10 scroll-mt-10 bg-white py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <MealStripCarousel />
          <div className="mt-8 text-center">
            <WaitlistModalButton placement="waitlist-hero" />
            <p className="mt-3 font-campton text-sm text-[#8A8078]">
              Launching this spring in Toronto — waitlist members get first access.
            </p>
            <p className="mt-5 font-campton text-sm text-[#5C554E]">
              Hungry now?{" "}
              <a href="/first-chop" className="font-semibold text-[#FF7C36] underline underline-offset-4 hover:text-[#FF6B1F]">
                Reserve the First Chop Pack
              </a>{" "}
              — 3 meals, $45 founding price, only 8 packs, no payment today.
            </p>
          </div>
        </div>
      </div>

      {/* What FoodGenie is — back to the orangey cream brand background;
          the white band above is only behind the carousel area */}
      <section id="what-is-foodgenie" className="scroll-mt-10 bg-[#FFF8EF] py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-8">
          <div className="flex justify-center text-[#FF7C36]"><SmileMark className="h-7 w-20" /></div>
          <p className="mt-3 text-center font-calligraffitti text-lg text-[#FF7C36]">
            Built for Us, By Us!
          </p>
          <h2 className="mt-2 text-center font-recoleta text-3xl leading-tight text-[#222021] sm:text-4xl">
            What is FoodGenie?
          </h2>
          <div className="mx-auto mt-6 max-w-3xl space-y-4 text-center font-campton text-base leading-relaxed text-[#5C554E]">
            <p>
              FoodGenie brings home-style Nigerian meals to busy professionals
              in Toronto. Instead of cooking after a long day, or paying
              $25 to $35 for a single meal on a delivery app, you choose your
              meals for the week and we cook them fresh, twice a week, and
              deliver them to your door.
            </p>
            <p>
              Jollof rice, egusi soup, ewedu, okpa, beans and yam, bitterleaf
              soup, efo riro, ofada rice, moi moi — the dishes that taste
              like home, made the home-style way, on a reliable Monday and
              Thursday schedule.
            </p>
          </div>
          <ul className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-2">
            {promise.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm"
              >
                <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#FF7C36]" />
                <span className="font-campton text-sm text-[#5C554E]">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How It Works — same steps as the main site page */}
      <section id="how-it-works" className="scroll-mt-10 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-8">
          <div className="flex justify-center text-[#FF7C36]"><SmileMark className="h-7 w-20" /></div>
          <p className="mt-3 text-center font-calligraffitti text-lg text-[#FF7C36]">
            Simple, Fresh, Home-Style
          </p>
          <h2 className="mt-2 text-center font-recoleta text-3xl leading-tight text-[#222021] sm:text-4xl">
            How It Works
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="rounded-2xl bg-white p-6 text-center shadow-sm">
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7C36] font-recoleta text-xl text-white">
                  {s.n}
                </div>
                <h3 className="mb-2 font-recoleta text-xl text-[#222021]">{s.t}</h3>
                <p className="font-campton text-sm leading-relaxed text-[#6B6B6B]">{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <WaitlistModalButton placement="waitlist-how-it-works" />
            <p className="mt-3 font-campton text-sm text-[#8A8078]">
              Launching this spring in Toronto — waitlist members get first access.
            </p>
          </div>
        </div>
      </section>

      {/* Our Story — summary of the About Us page */}
      <section id="our-story" className="scroll-mt-10 bg-white py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-8">
          <div className="flex justify-center text-[#FF7C36]"><SmileMark className="h-7 w-20" /></div>
          <p className="mt-3 text-center font-calligraffitti text-lg text-[#FF7C36]">Our Story</p>
          <h2 className="mt-2 text-center font-recoleta text-3xl leading-tight text-[#222021] sm:text-4xl">
            Too busy to cook. Too far from home.
          </h2>
          <div className="mx-auto mt-6 max-w-3xl space-y-4 font-campton text-base leading-relaxed text-[#5C554E]">
            <p>
              FoodGenie was born from a simple idea: nobody should miss out on
              the food that feels like home just because life gets busy.
            </p>
            <p>
              Between work, commute and everything else, weekday cooking is
              nearly impossible for many Nigerians in Toronto. Delivery apps
              fill the gap, but a single Nigerian meal there can cost $25 to
              $35, and the options are limited. A jollof here, a pepper soup
              there, not a full home-style experience.
            </p>
            <p>
              So we built FoodGenie. Choose a minimum of 3 meals a week, we
              prepare them fresh twice a week, and deliver on a reliable
              schedule. Restaurant-quality comfort, zero effort, made the way
              it should taste.
            </p>
          </div>

          <h3 className="mt-12 text-center font-recoleta text-2xl text-[#222021] sm:text-3xl">
            Convenience. Community. Culture.
          </h3>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl bg-[#FFEBC233] p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7C36]/10">
                  <Icon className="h-5 w-5 text-[#FF7C36]" />
                </div>
                <h4 className="mb-2 font-recoleta text-xl text-[#222021]">{title}</h4>
                <p className="font-campton text-sm leading-relaxed text-[#6B6B6B]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs — the exact FAQ div/component from the main site */}
      <section id="faqs" className="scroll-mt-10">
        <FAQ />
      </section>

      {/* Main-site footer, its banner button opens the same modal */}
      <Footer waitlistCta="modal" variant="waitlist" />
    </main>
  );
}
