import type { Metadata } from "next";
import MealCarousel from "@/components/PageLayout/Home/MealCarousel";
import WaitlistForm from "@/components/PageLayout/Home/WaitlistForm";
import { waitlistMetadata } from "@/lib/seo";

// Indexable pre-launch (approved Jan 1 2027): canonical points at the
// waitlist subdomain even when reached via /coming-soon on the main domain,
// so only the waitlist landing enters the index, never the gated main site.
export const metadata: Metadata = waitlistMetadata();

/**
 * Public pre-launch landing, served on waitlist.foodgeniemeals.ca (middleware
 * rewrites that host here) and at /coming-soon on the main domain.
 * Deliberately outside the (web) layout: no main-site nav while gated.
 */
export default function ComingSoonPage() {
  return (
    <main className="min-h-screen bg-[#FFF8EF] px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-center font-recoleta text-3xl text-[#FF7C36]">FoodGenie</p>
        <p className="mt-6 text-center font-campton text-sm font-semibold uppercase tracking-wide text-[#FF7C36]">
          Launching this spring in Toronto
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

        <div className="mt-10 grid items-start gap-8 md:grid-cols-2">
          <MealCarousel />
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="font-recoleta text-2xl text-[#222021]">Join the waitlist</h2>
            <p className="mb-5 mt-1 font-campton text-sm text-[#5C554E]">
              Tell us how many meals a week you would want — it helps us plan
              the first menu.
            </p>
            <WaitlistForm placement="waitlist-subdomain" tone="light" />
          </div>
        </div>

        <footer className="mt-12 text-center font-campton text-xs text-[#8A8078]">
          <a className="underline" href="/privacy">Privacy</a>
          {" · "}
          <a className="underline" href="/terms">Terms</a>
          {" · "}
          <a className="underline" href="/contact">Contact</a>
          <p className="mt-2">Fresh Nigerian Meals in Toronto · order@foodgeniemeals.ca</p>
        </footer>
      </div>
    </main>
  );
}
