"use client";
import React, { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Loader2, MailCheck } from "lucide-react";
import {
  buildWaitlistSource, captureUtm, isValidEmail, joinWaitlist,
  MEALS_PER_WEEK_OPTIONS, WEEKLY_BUDGET_OPTIONS,
} from "@/lib/api/waitlist";
import { trackWaitlistSignup } from "@/lib/analytics";

type Status = "idle" | "submitting" | "joined" | "already" | "error";

/**
 * Launch waitlist signup mirroring the original popup: name (optional),
 * email, meals-per-week and weekly-budget selects, required consent.
 * `source` sent to the backend carries the placement, page path and any
 * UTM/ref params on the URL. No signup count is shown anywhere — we only
 * confirm the person's own spot.
 */
export default function WaitlistForm({
  placement = "hero",
  tone = "dark",
}: {
  placement?: string;
  /** "dark" = over the hero image / footer banner; "light" = on cream/white. */
  tone?: "dark" | "light";
}) {
  const pathname = usePathname() ?? "/home";
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mealsPerWeek, setMealsPerWeek] = useState("");
  const [weeklyBudget, setWeeklyBudget] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  const dark = tone === "dark";
  const inputClass = `w-full rounded-lg px-4 py-3 font-campton text-sm focus:outline-none focus:ring-2 focus:ring-[#FF7C36] ${
    dark
      ? "bg-white text-gray-800 placeholder:text-gray-400"
      : "bg-white border border-[#E8D9C8] text-[#222021] placeholder:text-[#B8AFA6]"
  }`;
  const labelClass = `block font-campton text-xs font-semibold mb-1.5 text-left ${
    dark ? "text-white" : "text-[#222021]"
  }`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "submitting") return;
    if (!isValidEmail(email)) {
      setStatus("error");
      setError("Please enter a valid email address.");
      return;
    }
    if (!mealsPerWeek || !weeklyBudget) {
      setStatus("error");
      setError("Please tell us how many meals a week you'd want and your weekly budget.");
      return;
    }
    if (!consent) {
      setStatus("error");
      setError("Please tick the consent box so we can email you about the launch.");
      return;
    }
    setStatus("submitting");
    setError(null);
    try {
      const search = typeof window !== "undefined" ? window.location.search : "";
      const result = await joinWaitlist({
        name: name.trim() || undefined,
        email,
        mealsPerWeek,
        weeklyBudget,
        source: buildWaitlistSource(placement, pathname, search),
        ...captureUtm(search),
        consent: true,
      });
      trackWaitlistSignup(placement, !!result.alreadyOnWaitlist);
      setStatus(result.alreadyOnWaitlist ? "already" : "joined");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again in a moment."
      );
    }
  }

  if (status === "joined" || status === "already") {
    const already = status === "already";
    return (
      <div
        role="status"
        className={`max-w-xl rounded-2xl px-5 py-4 text-left ${
          dark ? "bg-white/95" : "bg-[#FFF1E4] border border-[#FFD4B3]"
        }`}
      >
        <p className="flex items-center gap-2 font-recoleta text-[#222021] text-lg">
          {already ? (
            <MailCheck className="w-5 h-5 text-[#FF7C36] shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#FF7C36] shrink-0" />
          )}
          {already ? "You're already on the list" : "You're on the list"}
        </p>
        <p className="font-campton text-sm text-[#55504B] mt-1">
          {already
            ? "This email is already signed up for the Toronto launch, so there's nothing else to do. We'll email you when we open this spring."
            : "Thanks for joining. We'll email you when FoodGenie launches in Toronto this spring, so you can be among the first to order."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl text-left">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="sm:w-2/5">
          <label htmlFor={`waitlist-name-${uid}`} className={labelClass}>
            Name <span className={dark ? "text-white/70 font-normal" : "text-[#868686] font-normal"}>(optional)</span>
          </label>
          <input
            id={`waitlist-name-${uid}`}
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex-1">
          <label htmlFor={`waitlist-email-${uid}`} className={labelClass}>
            Email
          </label>
          <input
            id={`waitlist-email-${uid}`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mt-3">
        <div className="flex-1">
          <label htmlFor={`waitlist-meals-${uid}`} className={labelClass}>
            Meals per week
          </label>
          <select
            id={`waitlist-meals-${uid}`}
            value={mealsPerWeek}
            onChange={(e) => setMealsPerWeek(e.target.value)}
            required
            className={`${inputClass} ${mealsPerWeek ? "" : "text-gray-400"}`}
          >
            <option value="" disabled>
              How many meals a week?
            </option>
            {MEALS_PER_WEEK_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} meals
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label htmlFor={`waitlist-budget-${uid}`} className={labelClass}>
            Weekly budget
          </label>
          <select
            id={`waitlist-budget-${uid}`}
            value={weeklyBudget}
            onChange={(e) => setWeeklyBudget(e.target.value)}
            required
            className={`${inputClass} ${weeklyBudget ? "" : "text-gray-400"}`}
          >
            <option value="" disabled>
              Your weekly budget?
            </option>
            {WEEKLY_BUDGET_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} / week
              </option>
            ))}
          </select>
        </div>
      </div>

      <label
        htmlFor={`waitlist-consent-${uid}`}
        className={`mt-3 flex items-start gap-2.5 font-campton text-xs leading-relaxed cursor-pointer ${
          dark ? "text-white/90" : "text-[#55504B]"
        }`}
      >
        <input
          id={`waitlist-consent-${uid}`}
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          required
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF7C36]"
        />
        <span>
          Yes, email me about FoodGenie&apos;s Toronto launch this spring and
          occasional menu news. I can unsubscribe at any time. See our{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-[#FF7C36]">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {status === "error" && error && (
        <p role="alert" className={`mt-3 font-campton text-sm ${dark ? "text-[#FFD4B3]" : "text-red-700"}`}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-70 text-white font-campton font-semibold px-6 py-3 text-base transition-colors cursor-pointer"
      >
        {status === "submitting" && <Loader2 className="w-4 h-4 animate-spin" />}
        {status === "submitting" ? "Joining…" : "Join the waitlist"}
      </button>
    </form>
  );
}
