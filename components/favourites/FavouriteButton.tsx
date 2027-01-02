"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { getAuthState } from "@/lib/auth-state";
import { useFavouritesStore } from "@/store/favouritesStore";

/**
 * Heart toggle for a meal. Signed-in: optimistic toggle via the shared
 * store. Guest: opens a small sign-in prompt that preserves the current
 * page as the post-login return path.
 */
export default function FavouriteButton({
  mealId,
  mealName,
  className = "",
}: {
  mealId: string;
  mealName: string;
  className?: string;
}) {
  const pathname = usePathname() ?? "/meals";
  const isFavourite = useFavouritesStore((s) => s.ids.includes(mealId));
  const load = useFavouritesStore((s) => s.load);
  const toggle = useFavouritesStore((s) => s.toggle);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    const auth = getAuthState();
    setSignedIn(Boolean(auth));
    if (auth) load();
  }, [load, pathname]);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) {
      setPromptOpen((open) => !open);
      return;
    }
    const ok = await toggle(mealId);
    if (!ok) {
      toast.error("Couldn't update your favourites. Please try again.");
    }
  };

  const label = isFavourite
    ? `Remove ${mealName} from favourites`
    : `Save ${mealName} to favourites`;

  return (
    <span className={className}>
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={signedIn ? isFavourite : undefined}
        aria-label={label}
        title={label}
        // globals.css gives every button min-height: 2rem; pin explicit
        // sizes inline (same fix as the carousel/radio controls) so the
        // heart stays a round 40px target.
        style={{
          height: 40,
          width: 40,
          minHeight: 40,
          minWidth: 40,
          maxHeight: 40,
          padding: 0,
          lineHeight: 0,
          appearance: "none",
        }}
        className="flex shrink-0 cursor-pointer appearance-none items-center justify-center rounded-full border border-[#F0E2D4] bg-white/95 shadow-sm transition-colors hover:border-[#FF7C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7C36] focus-visible:ring-offset-2 active:scale-95"
      >
        <Heart
          aria-hidden="true"
          className="h-5 w-5"
          style={
            isFavourite && signedIn
              ? { color: "#FF7C36", fill: "#FF7C36" }
              : { color: "#868686", fill: "none" }
          }
        />
      </button>
      {promptOpen && !signedIn && (
        <span
          role="dialog"
          aria-label="Sign in to save favourites"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-56 rounded-xl border border-[#F0E2D4] bg-white p-4 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="block font-campton text-sm font-semibold text-[#222021]">
            Sign in to save favourites
          </span>
          <span className="mt-1 block font-campton text-xs leading-relaxed text-[#868686]">
            Keep the meals you love in one place and get picks based on them.
          </span>
          <Link
            href={`/login?next=${encodeURIComponent(pathname)}`}
            className="mt-3 block rounded-lg bg-[#FF7C36] px-4 py-2 text-center font-campton text-sm font-medium text-white transition-colors hover:bg-[#FF6B1F]"
          >
            Sign in
          </Link>
        </span>
      )}
    </span>
    </span>
  );
}
