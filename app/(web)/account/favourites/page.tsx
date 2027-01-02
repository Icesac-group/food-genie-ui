"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getAuthState } from "@/lib/auth-state";
import {
  FavouriteEntry,
  getFavourites,
  getSuggestions,
  setSuggestionsOptOut,
} from "@/lib/api/favourites";
import { useFavouritesStore } from "@/store/favouritesStore";
import MealMiniCard from "@/components/favourites/MealMiniCard";
import PickedForYou from "@/components/favourites/PickedForYou";

export default function FavouritesPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [entries, setEntries] = useState<FavouriteEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [optedOut, setOptedOut] = useState(false);
  const [optOutBusy, setOptOutBusy] = useState(false);
  const favouriteIds = useFavouritesStore((s) => s.ids);
  const toggle = useFavouritesStore((s) => s.toggle);
  const clearStore = useFavouritesStore((s) => s.clear);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [favourites, suggestions] = await Promise.all([
        getFavourites(),
        // Suggestions double as the source of the current opt-out state;
        // failure here must not block the favourites list.
        getSuggestions(1).catch(() => null),
      ]);
      setEntries(favourites);
      if (suggestions) setOptedOut(suggestions.optedOut);
      setLoadError(null);
      useFavouritesStore.setState({
        ids: favourites.map((e) => e.meal._id),
        loaded: true,
      });
    } catch {
      setEntries([]);
      setLoadError(
        "We couldn't load your favourites right now. Please try again in a moment."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const auth = getAuthState();
    setSignedIn(Boolean(auth));
    setAuthChecked(true);
    if (auth) load();
    else setLoading(false);
  }, [load]);

  // Keep the grid in sync when a heart is toggled anywhere on the page.
  const visibleEntries = entries.filter((e) => favouriteIds.includes(e.meal._id));

  const handleRemove = async (mealId: string, mealName: string) => {
    const ok = await toggle(mealId);
    if (ok) toast.success(`Removed ${mealName} from favourites`);
    else toast.error("Couldn't update your favourites. Please try again.");
  };

  const handleClearAll = async () => {
    try {
      await clearStore();
      setEntries([]);
      setConfirmingClear(false);
      toast.success("All favourites cleared");
    } catch {
      toast.error("Couldn't clear your favourites. Please try again.");
    }
  };

  const handleOptOutToggle = async () => {
    const next = !optedOut;
    setOptedOut(next);
    setOptOutBusy(true);
    try {
      await setSuggestionsOptOut(next);
      toast.success(
        next ? "Suggestions turned off" : "Suggestions turned on"
      );
    } catch {
      setOptedOut(!next);
      toast.error("Couldn't save that preference. Please try again.");
    } finally {
      setOptOutBusy(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-[#FFF9F0]">
        <p className="font-campton text-sm text-[#868686]">Loading…</p>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-[#FFF9F0] px-5 py-16">
        <div className="w-full max-w-md rounded-2xl border border-[#F0E2D4] bg-white p-8 text-center shadow-sm">
          <Heart className="mx-auto mb-4 h-10 w-10 text-[#FF7C36]" />
          <h1 className="mb-2 font-recoleta text-2xl text-[#222021]">
            Sign in to see your favourites
          </h1>
          <p className="mb-6 font-campton text-sm text-[#868686]">
            Save the meals you love and find them here whenever you come back.
          </p>
          <Link
            href="/login?next=%2Faccount%2Ffavourites"
            className="inline-block rounded-full bg-[#FF7C36] px-6 py-2.5 font-campton text-sm text-white transition-colors hover:bg-[#FF6B1F]"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] bg-[#FFF9F0]">
      <div className="container mx-auto px-5 py-10 md:px-[97px] md:py-14">
        <p className="font-calligraffitti text-xl leading-none text-[#FF7C36]">
          Your account
        </p>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-recoleta text-3xl text-[#222021] md:text-4xl">
              Your favourites
            </h1>
            <p className="mt-1 font-campton text-sm text-[#868686]">
              {visibleEntries.length === 1
                ? "1 saved meal"
                : `${visibleEntries.length} saved meals`}
            </p>
          </div>
          {visibleEntries.length > 0 &&
            (confirmingClear ? (
              <div className="flex items-center gap-2" role="group" aria-label="Confirm clear all favourites">
                <span className="font-campton text-sm text-[#222021]">
                  Clear all favourites?
                </span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="cursor-pointer rounded-full bg-red-600 px-4 py-2 font-campton text-sm text-white transition-colors hover:bg-red-700"
                >
                  Yes, clear all
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  className="cursor-pointer rounded-full border border-[#E0E0E0] bg-white px-4 py-2 font-campton text-sm text-[#222021] transition-colors hover:border-[#FF7C36]"
                >
                  Keep them
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-[#E0E0E0] bg-white px-4 py-2 font-campton text-sm text-[#222021] transition-colors hover:border-red-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear all
              </button>
            ))}
        </div>

        {loading ? (
          <p className="py-16 text-center font-campton text-lg text-[#9B9B9B]" role="status">
            Loading your favourites…
          </p>
        ) : loadError ? (
          <div className="py-16 text-center" role="alert">
            <p className="font-campton text-lg text-[#9B9B9B]">{loadError}</p>
            <button
              type="button"
              onClick={load}
              className="mt-4 cursor-pointer rounded-full bg-[#FF7C36] px-5 py-2 font-campton text-sm text-white hover:bg-[#FF6B1F]"
            >
              Try again
            </button>
          </div>
        ) : visibleEntries.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleEntries.map(({ meal }) => (
              <MealMiniCard
                key={meal._id}
                meal={meal}
                footer={
                  <button
                    type="button"
                    onClick={() => handleRemove(meal._id, meal.name)}
                    aria-label={`Remove ${meal.name} from favourites`}
                    className="mt-3 w-full cursor-pointer rounded-lg border border-[#E0E0E0] py-2 font-campton text-sm text-[#868686] transition-colors hover:border-red-400 hover:text-red-600"
                  >
                    Remove from favourites
                  </button>
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#F0E2D4] bg-white px-6 py-16 text-center">
            <Heart className="mx-auto mb-4 h-10 w-10 text-[#D8C7B4]" />
            <h2 className="mb-2 font-recoleta text-xl text-[#222021]">
              No favourites yet
            </h2>
            <p className="mx-auto mb-6 max-w-sm font-campton text-sm text-[#868686]">
              Tap the heart on any meal and it will be saved here for next time.
            </p>
            <Link
              href="/meals"
              className="inline-block rounded-full bg-[#FF7C36] px-6 py-2.5 font-campton text-sm text-white transition-colors hover:bg-[#FF6B1F]"
            >
              Browse meals
            </Link>
          </div>
        )}

        {/* Suggestions preference */}
        <section
          aria-label="Suggestions preference"
          className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F0E2D4] bg-white p-5 shadow-sm"
        >
          <div className="max-w-xl">
            <h2 className="font-recoleta text-lg text-[#222021]">
              Picked for you suggestions
            </h2>
            <p className="mt-1 font-campton text-sm leading-relaxed text-[#868686]">
              Suggestions use only your favourites and orders. Turn off anytime.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!optedOut}
            aria-label="Picked for you suggestions"
            disabled={optOutBusy}
            onClick={handleOptOutToggle}
            // Explicit inline size: globals.css min-height stretches small
            // switch buttons into ovals (same fix as radio/checkbox).
            style={{
              height: 28,
              width: 52,
              minHeight: 28,
              minWidth: 52,
              maxHeight: 28,
              padding: 0,
              lineHeight: 0,
              appearance: "none",
            }}
            className={`relative shrink-0 cursor-pointer appearance-none rounded-full border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2 disabled:opacity-50 ${
              optedOut ? "bg-[#D0D0D0]" : "bg-[#FF7C36]"
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute top-[3px] block rounded-full bg-white shadow transition-all"
              style={{
                height: 22,
                width: 22,
                left: optedOut ? 3 : 27,
              }}
            />
          </button>
        </section>
      </div>

      {!optedOut && <PickedForYou className="bg-white/60" />}
    </div>
  );
}
