"use client";
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/api/http";
import { listSavedCards, deleteSavedCard, SavedCardInfo } from "@/lib/api/payments";
import { squareConfig, squarePostalHint } from "@/lib/square-config";

export interface SquarePaymentChoice {
  sourceId?: string;
  savedCardId?: string;
  saveCard?: boolean;
  verificationToken?: string;
}
export interface SquarePaymentHandle {
  /** Tokenize the Square card element (or return the chosen saved card). Throws with a user-facing message on failure. */
  getPaymentChoice: () => Promise<SquarePaymentChoice>;
  isConfigured: boolean;
}

const { appId: APP_ID, locationId: LOCATION_ID, isProd: IS_PROD } = squareConfig;
export const squareConfigured = squareConfig.configured;
if (!squareConfigured && typeof window !== "undefined") {
  console.error(
    "[FoodGenie] Square card payments are not configured correctly:\n" +
      squareConfig.problems.map((p) => ` - ${p}`).join("\n") +
      "\nSet NEXT_PUBLIC_SQUARE_APPLICATION_ID, NEXT_PUBLIC_SQUARE_LOCATION_ID and " +
      "NEXT_PUBLIC_SQUARE_ENVIRONMENT (sandbox|production) in the hosting env, then redeploy.",
  );
}

declare global { interface Window { Square?: any } }

function loadSquareScript(): Promise<any> {
  if (window.Square) return Promise.resolve(window.Square);
  return new Promise((resolve, reject) => {
    const src = IS_PROD
      ? "https://web.squarecdn.com/v1/square.js"
      : "https://sandbox.web.squarecdn.com/v1/square.js";
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Square));
      existing.addEventListener("error", reject);
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve(window.Square);
    script.onerror = () => reject(new Error("Could not load Square's secure card form"));
    document.head.appendChild(script);
  });
}

/**
 * Square Web Payments SDK card element + saved-card picker.
 * Card numbers are typed into Square's iframe, never into FoodGenie state.
 */
const SquarePaymentSection = forwardRef<
  SquarePaymentHandle,
  { idPrefix?: string; allowSaveCard?: boolean }
>(
  // allowSaveCard=false for guest checkout: no saved-card list, no save
  // checkbox - saved cards belong to accounts.
  function SquarePaymentSection({ idPrefix = "sq", allowSaveCard = true }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<any>(null);
    const paymentsRef = useRef<any>(null);
    const [ready, setReady] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [savedCards, setSavedCards] = useState<SavedCardInfo[]>([]);
    const [choice, setChoice] = useState<string>("new"); // "new" | saved card id
    const [saveCard, setSaveCard] = useState(false);

    useEffect(() => {
      if (!squareConfigured) return;
      let cancelled = false;
      (async () => {
        try {
          const Square = await loadSquareScript();
          const payments = Square.payments(APP_ID, LOCATION_ID);
          paymentsRef.current = payments;
          const card = await payments.card();
          if (cancelled || !containerRef.current) return;
          await card.attach(containerRef.current);
          cardRef.current = card;
          setReady(true);
        } catch (e: any) {
          if (!cancelled) {
            const raw = e?.message || "";
            if (/applicationId|locationId/i.test(raw)) {
              console.error("[FoodGenie] Square rejected its configuration:", raw,
                "Check NEXT_PUBLIC_SQUARE_APPLICATION_ID / NEXT_PUBLIC_SQUARE_LOCATION_ID / NEXT_PUBLIC_SQUARE_ENVIRONMENT in the hosting env, then redeploy.");
              setLoadError("Card payments are temporarily unavailable due to a configuration issue. Please try again later or choose another payment option.");
            } else {
              setLoadError(raw || "Square card form failed to load");
            }
          }
        }
      })();
      return () => { cancelled = true; cardRef.current?.destroy?.().catch(() => {}); };
    }, []);

    useEffect(() => {
      if (!allowSaveCard || !getAccessToken()) return;
      listSavedCards()
        .then((cards) => {
          setSavedCards(cards);
          if (cards.length) setChoice(cards[0].id);
        })
        .catch(() => {});
    }, [allowSaveCard]);

    useImperativeHandle(ref, () => ({
      isConfigured: squareConfigured,
      async getPaymentChoice(): Promise<SquarePaymentChoice> {
        if (!squareConfigured) {
          throw new Error("Card payments are not set up yet. Please choose cash or try again later.");
        }
        if (allowSaveCard && choice !== "new") return { savedCardId: choice };
        if (!cardRef.current || !ready) throw new Error("Secure card form is still loading, please wait a moment.");
        const result = await cardRef.current.tokenize();
        if (result.status !== "OK") {
          throw new Error(result.errors?.[0]?.message || "Please check your card details.");
        }
        return { sourceId: result.token, saveCard: allowSaveCard ? saveCard : false };
      },
    }));

    const removeCard = async (id: string) => {
      try {
        await deleteSavedCard(id);
        setSavedCards((c) => c.filter((x) => x.id !== id));
        if (choice === id) setChoice("new");
        toast.success("Saved card removed");
      } catch (e: any) {
        toast.error(e?.message || "Could not remove card");
      }
    };

    if (!squareConfigured) {
      return (
        <div className="p-4 bg-[#FFF9F0] border border-[#FFD4B3] rounded-lg">
          <p className="font-campton text-sm text-[#868686]">
            Card payments are temporarily unavailable (Square is not configured correctly yet). Please try again later or choose another payment option.
            Your card details are never entered or stored on FoodGenie.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {allowSaveCard && savedCards.length > 0 && (
          <RadioGroup value={choice} onValueChange={setChoice} className="space-y-2">
            {savedCards.map((c) => (
              <div key={c.id} className="flex items-center gap-2 p-3 border border-[#E0E0E0] rounded-lg">
                <RadioGroupItem value={c.id} id={`${idPrefix}-${c.id}`} />
                <Label htmlFor={`${idPrefix}-${c.id}`} className="font-campton text-sm flex-1 cursor-pointer">
                  {(c.brand || "Card")} •••• {c.last4}
                  {c.expMonth && c.expYear ? ` · exp ${String(c.expMonth).padStart(2, "0")}/${String(c.expYear).slice(-2)}` : ""}
                </Label>
                <button type="button" aria-label="Remove saved card" onClick={() => removeCard(c.id)}
                  className="text-[#868686] hover:text-red-500 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2 p-3 border border-[#E0E0E0] rounded-lg">
              <RadioGroupItem value="new" id={`${idPrefix}-new`} />
              <Label htmlFor={`${idPrefix}-new`} className="font-campton text-sm flex-1 cursor-pointer">
                Use a new card
              </Label>
            </div>
          </RadioGroup>
        )}

        {choice === "new" && (
          <>
            <div>
              <Label className="font-campton text-[#868686] text-sm mb-2 block">Card details</Label>
              <div ref={containerRef} className="border border-[#E0E0E0] rounded-lg p-3 min-h-[52px] bg-white" />
              {!ready && !loadError && (
                <p className="font-campton text-xs text-[#868686] mt-1">Loading secure card form…</p>
              )}
              {loadError && <p className="font-campton text-xs text-red-500 mt-1">{loadError}</p>}
              <p className="font-campton text-xs text-[#868686] mt-1">{squarePostalHint(IS_PROD)}</p>
            </div>
            {allowSaveCard && (
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)}
                className="mt-1 h-4 w-4 min-h-0 shrink-0 accent-[#FF7C36]" />
              <span className="font-campton text-sm text-[#222021]">
                Save this card with Square for future orders. FoodGenie only keeps the
                brand and last 4 digits; you can remove it anytime.
              </span>
            </label>
            )}
          </>
        )}
        <div className="flex items-center gap-2 text-[#868686] text-xs font-campton">
          <Lock className="w-3 h-3" />
          <span>Payments are processed securely by Square. Card details never touch FoodGenie servers.</span>
        </div>
      </div>
    );
  },
);

export default SquarePaymentSection;
