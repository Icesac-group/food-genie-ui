"use client";
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/api/http";
import { listSavedCards, deleteSavedCard, SavedCardInfo } from "@/lib/api/payments";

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

const APP_ID = process.env.NEXT_PUBLIC_SQUARE_APPLICATION_ID;
const LOCATION_ID = process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID;
const IS_PROD = process.env.NEXT_PUBLIC_SQUARE_ENVIRONMENT === "production";
export const squareConfigured = Boolean(APP_ID && LOCATION_ID);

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
const SquarePaymentSection = forwardRef<SquarePaymentHandle, { idPrefix?: string }>(
  function SquarePaymentSection({ idPrefix = "sq" }, ref) {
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
          if (!cancelled) setLoadError(e?.message || "Square card form failed to load");
        }
      })();
      return () => { cancelled = true; cardRef.current?.destroy?.().catch(() => {}); };
    }, []);

    useEffect(() => {
      if (!getAccessToken()) return;
      listSavedCards()
        .then((cards) => {
          setSavedCards(cards);
          if (cards.length) setChoice(cards[0].id);
        })
        .catch(() => {});
    }, []);

    useImperativeHandle(ref, () => ({
      isConfigured: squareConfigured,
      async getPaymentChoice(): Promise<SquarePaymentChoice> {
        if (!squareConfigured) {
          throw new Error("Card payments are not set up yet. Please choose cash or try again later.");
        }
        if (choice !== "new") return { savedCardId: choice };
        if (!cardRef.current || !ready) throw new Error("Secure card form is still loading, please wait a moment.");
        const result = await cardRef.current.tokenize();
        if (result.status !== "OK") {
          throw new Error(result.errors?.[0]?.message || "Please check your card details.");
        }
        return { sourceId: result.token, saveCard };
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
            Card payments are being set up (Square sandbox keys not configured yet).
            Your card details are never entered or stored on FoodGenie.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {savedCards.length > 0 && (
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
            </div>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)}
                className="mt-1 accent-[#FF7C36]" />
              <span className="font-campton text-sm text-[#222021]">
                Save this card with Square for future orders. FoodGenie only keeps the
                brand and last 4 digits; you can remove it anytime.
              </span>
            </label>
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
