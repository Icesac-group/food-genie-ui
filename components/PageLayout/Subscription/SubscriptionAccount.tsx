"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, CalendarDays, Check, CreditCard, Lock, Minus, Pause, Play,
  Plus, Repeat, SkipForward, ArrowLeftRight, Timer, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { getAuthState } from "@/lib/auth-state";
import { formatCents } from "@/lib/api/admin";
import { listSavedCards } from "@/lib/api/payments";
import { getCurrentWeeklyMenu } from "@/lib/data/mealsData";
import {
  AssignedDay, DELIVERY_PREFERENCES, DeliveryDay, DeliveryPreference, MySubscription,
  MyWeek, SelectionItem, SubscriptionAction, SubscriptionPlan, WeekMeal,
  createSubscription, deliveryPreferenceLabel, formatCountdown, formatDayLabel,
  getMySubscription, getMyWeek, getSubscriptionPlans, needsPaymentAttention,
  nextSelectableWeekStart, splitCounts, subscriptionAction, swapWeekItem,
  saveWeekSelection, updateSubscription,
} from "@/lib/api/subscriptions";

/** Preview assignments when the backend has not assigned days yet. */
export function deriveAssignments(
  selection: SelectionItem[],
  meals: WeekMeal[],
  pref: DeliveryPreference,
  weekStart: string
): AssignedDay[] {
  const total = selection.reduce((s, i) => s + i.quantity, 0);
  const counts = splitCounts(total, pref);
  const nameOf = (id: string) => meals.find((m) => m.mealId === id)?.name;
  const days: AssignedDay[] = [
    { day: "monday", date: weekStart, items: [] },
    { day: "thursday", date: undefined, items: [] },
  ];
  let mondayLeft = counts.monday;
  for (const item of selection) {
    let remaining = item.quantity;
    if (mondayLeft > 0) {
      const qty = Math.min(remaining, mondayLeft);
      days[0].items.push({ mealId: item.mealId, quantity: qty, name: nameOf(item.mealId) });
      mondayLeft -= qty; remaining -= qty;
    }
    if (remaining > 0) days[1].items.push({ mealId: item.mealId, quantity: remaining, name: nameOf(item.mealId) });
  }
  return days.filter((d) => d.items.length > 0);
}

const cardClass = "min-w-0 bg-white border border-[#F0E2D4] rounded-2xl shadow-sm p-5 md:p-6";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-50 disabled:cursor-not-allowed text-white font-campton text-sm font-semibold px-6 py-2.5 cursor-pointer";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#E8D9C8] hover:border-[#FF7C36] hover:text-[#FF7C36] disabled:opacity-50 disabled:cursor-not-allowed bg-white text-[#222021] font-campton text-sm px-5 py-2.5 cursor-pointer";

function ConfirmDialog({ title, body, confirmLabel, danger, busy, onCancel, onConfirm }: {
  title: string; body: string; confirmLabel: string; danger?: boolean; busy?: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <h2 className="font-recoleta text-[#222021] text-xl mb-2">{title}</h2>
        <p className="font-campton text-[#868686] text-sm mb-6">{body}</p>
        <div className="flex flex-wrap gap-3 justify-end">
          <button type="button" onClick={onCancel} disabled={busy} className={ghostBtn}>Keep as is</button>
          <button type="button" onClick={onConfirm} disabled={busy}
            className={danger ? `${primaryBtn} !bg-red-600 hover:!bg-red-700` : primaryBtn}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SubscriptionAccount() {
  const [auth, setAuth] = useState<ReturnType<typeof getAuthState>>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [plansFallback, setPlansFallback] = useState(false);
  const [subscription, setSubscription] = useState<MySubscription | null>(null);
  const [subUnavailable, setSubUnavailable] = useState(false);
  const [week, setWeek] = useState<MyWeek | null>(null);
  const [weekUnavailable, setWeekUnavailable] = useState(false);
  const [meals, setMeals] = useState<WeekMeal[]>([]);
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [savedSelection, setSavedSelection] = useState<Record<string, number>>({});
  const [mealsPerWeek, setMealsPerWeek] = useState(5);
  const [preference, setPreference] = useState<DeliveryPreference>("split");
  const [savedCard, setSavedCard] = useState<MySubscription["savedCard"]>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<SubscriptionAction | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const weekStartRef = useRef(nextSelectableWeekStart());
  const weekStart = week?.weekStart ?? weekStartRef.current;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const applyWeek = useCallback((w: MyWeek | null) => {
    if (!w) return;
    setWeek(w);
    if (w.meals.length) setMeals(w.meals);
    const sel: Record<string, number> = {};
    w.selection.forEach((i) => { sel[i.mealId] = i.quantity; });
    setSelection(sel); setSavedSelection(sel);
  }, []);

  const loadWeek = useCallback(async () => {
    const { week: w, unavailable } = await getMyWeek(weekStartRef.current);
    setWeekUnavailable(unavailable);
    if (w) { applyWeek(w); if (w.meals.length) return; }
    // Fallback: published weekly menu (specials merged) for meal picking.
    try {
      const { menu, meals: menuMeals } = await getCurrentWeeklyMenu();
      setMeals(menuMeals.map((m) => ({
        mealId: m._id, name: m.name, description: m.description,
        priceCents: m.price, image: m.image, badge: m.special?.badge,
      })));
      if (!w && menu.cutoffDate) {
        setWeek({
          weekStart: weekStartRef.current, cutoffAt: new Date(menu.cutoffDate).toISOString(),
          locked: Date.now() > new Date(menu.cutoffDate).getTime(), skipped: false,
          autoRepeated: false, meals: [], selection: [], assignments: [], raw: null,
        });
      }
    } catch { /* no published menu yet — empty state below */ }
  }, [applyWeek]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const state = getAuthState();
    setAuth(state); setAuthChecked(true);
    try {
      const planResult = await getSubscriptionPlans();
      setPlans(planResult.plans); setPlansFallback(planResult.fromFallback);
      if (planResult.plans.length && !planResult.plans.some((p) => p.mealsPerWeek === 5)) {
        setMealsPerWeek(planResult.plans[0].mealsPerWeek);
      }
      if (!state) return;
      const { subscription: sub, unavailable } = await getMySubscription();
      setSubscription(sub); setSubUnavailable(unavailable);
      if (sub) {
        setMealsPerWeek(sub.mealsPerWeek);
        setPreference(sub.deliveryPreference);
        setSavedCard(sub.savedCard);
      }
      if (!sub?.savedCard) {
        listSavedCards().then((cards) => {
          const first = Array.isArray(cards) ? cards[0] : null;
          if (first) setSavedCard({ brand: first.brand, last4: first.last4, expMonth: first.expMonth, expYear: first.expYear });
        }).catch(() => {});
      }
      await loadWeek();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your subscription.");
    } finally { setLoading(false); }
  }, [loadWeek]);

  useEffect(() => { load(); }, [load]);

  const planTotal = subscription?.mealsPerWeek ?? mealsPerWeek;
  const selectedTotal = useMemo(() => Object.values(selection).reduce((s, q) => s + q, 0), [selection]);
  const selectionItems: SelectionItem[] = useMemo(
    () => Object.entries(selection).filter(([, q]) => q > 0).map(([mealId, quantity]) => ({ mealId, quantity })),
    [selection]
  );
  const selectionDirty = JSON.stringify(selectionItems) !==
    JSON.stringify(Object.entries(savedSelection).filter(([, q]) => q > 0).map(([mealId, quantity]) => ({ mealId, quantity })));
  const cutoffMs = week ? new Date(week.cutoffAt).getTime() - now : null;
  const locked = !!week?.locked || (cutoffMs !== null && cutoffMs <= 0);
  const split = splitCounts(mealsPerWeek, preference);
  const assignments: AssignedDay[] = week?.assignments.length
    ? week.assignments
    : deriveAssignments(selectionItems, meals, subscription?.deliveryPreference ?? preference, weekStart);
  const isCancelled = subscription?.status === "cancelled" || subscription?.status === "canceled";
  const isPaused = subscription?.status === "paused";
  const paymentAttention = needsPaymentAttention(subscription);

  async function handleCreateOrSave() {
    if (!auth) return;
    setBusy("plan"); setError(null);
    try {
      const saved = subscription && !isCancelled
        ? await updateSubscription(subscription.id, { mealsPerWeek, deliveryPreference: preference })
        : await createSubscription({ mealsPerWeek, deliveryPreference: preference });
      if (saved) { setSubscription(saved); setSavedCard(saved.savedCard ?? savedCard); }
      else await load();
      toast.success(subscription && !isCancelled ? "Plan updated" : "Subscription started — now pick this week's meals");
      await loadWeek();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your plan. Please try again.");
    } finally { setBusy(null); }
  }

  async function handleSaveSelection() {
    setBusy("selection"); setError(null);
    try {
      const updated = await saveWeekSelection(weekStart, selectionItems);
      if (updated && (updated.selection.length || updated.assignments.length)) applyWeek(updated);
      else { setSavedSelection(selection); await loadWeek(); }
      toast.success("Meals saved for this week");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your meals. Please try again.");
    } finally { setBusy(null); }
  }

  async function handleSwap(item: { mealId: string; quantity: number }, fromDay: DeliveryDay) {
    const toDay: DeliveryDay = fromDay === "monday" ? "thursday" : "monday";
    setBusy(`swap-${item.mealId}-${fromDay}`); setError(null);
    try {
      const updated = await swapWeekItem({ weekStart, mealId: item.mealId, fromDay, toDay, quantity: item.quantity });
      if (updated?.assignments.length) applyWeek(updated); else await loadWeek();
      toast.success(`Moved to ${toDay === "monday" ? "Monday" : "Thursday"}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not swap that delivery day.");
    } finally { setBusy(null); }
  }

  async function handleAction(action: SubscriptionAction) {
    if (!subscription) return;
    setBusy(action); setError(null);
    try {
      const updated = await subscriptionAction(
        subscription.id, action, action === "skip" ? { weekStart } : undefined);
      if (updated) setSubscription(updated); else await load();
      if (action === "skip") await loadWeek();
      toast.success({
        pause: "Subscription paused", resume: "Subscription resumed",
        skip: "This week skipped — no charge for it", cancel: "Subscription cancelled",
      }[action]);
      setConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${action} your subscription.`);
      setConfirm(null);
    } finally { setBusy(null); }
  }

  const confirmCopy: Record<SubscriptionAction, { title: string; body: string; label: string; danger?: boolean }> = {
    skip: { title: "Skip this week?", label: "Skip this week",
      body: `No meals and no charge for the week of ${formatDayLabel(weekStart, "monday")}. Your subscription continues the week after.` },
    pause: { title: "Pause your subscription?", label: "Pause subscription",
      body: "Deliveries and weekly charges stop until you resume. Your plan and saved card stay on file." },
    resume: { title: "Resume your subscription?", label: "Resume subscription",
      body: "Weekly deliveries and charges restart from the next selectable week." },
    cancel: { title: "Cancel your subscription?", label: "Cancel subscription", danger: true,
      body: "This stops all future deliveries and charges. Weeks already past the Thursday cutoff are still prepared and charged." },
  };

  return (
    <div className="bg-[#FFF9F0] min-h-[70vh]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 md:py-12">
        <p className="font-calligraffitti text-[#FF7C36] text-xl leading-none mb-1">My account</p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl mb-2">Your subscription</h1>
        <p className="font-campton text-[#868686] text-sm mb-8 max-w-2xl">
          Fresh Nigerian meals delivered in Toronto on <strong className="text-[#222021]">Mondays and Thursdays</strong>.
          Pick your meals before the <strong className="text-[#222021]">Thursday 11:59pm cutoff</strong> — if you
          don&apos;t choose, we&apos;ll repeat last week&apos;s meals where they&apos;re still on the menu.
        </p>

        {error && (
          <div role="alert" className="mb-5 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 font-campton text-sm text-red-800">
            <AlertTriangle className="w-5 h-5 shrink-0" /> <span>{error}</span>
          </div>
        )}
        {(subUnavailable || plansFallback || weekUnavailable) && auth && (
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 font-campton text-sm text-amber-900">
            Subscriptions are being set up on our side — you can explore plans and this week&apos;s menu now,
            and anything that can&apos;t save yet will say so plainly.
          </div>
        )}
        {paymentAttention && (
          <div role="alert" className="mb-5 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 font-campton text-sm text-red-800">
            <CreditCard className="w-5 h-5 shrink-0" />
            <span>
              <strong>Payment needs attention.</strong> Your last subscription charge didn&apos;t go through
              {subscription?.dunning?.attempts ? ` (${subscription.dunning.attempts} attempt${subscription.dunning.attempts === 1 ? "" : "s"})` : ""}
              {subscription?.dunning?.nextRetryAt
                ? ` — we'll retry on ${new Date(subscription.dunning.nextRetryAt).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`
                : ""}. Please update your saved card so your meals aren&apos;t paused.
            </span>
          </div>
        )}
        {isPaused && (
          <div className="mb-5 rounded-2xl border border-[#F0E2D4] bg-white p-4 font-campton text-sm text-[#222021]">
            Your subscription is <strong>paused</strong> — no deliveries or charges until you resume below.
          </div>
        )}
        {week?.skipped && (
          <div className="mb-5 rounded-2xl border border-[#F0E2D4] bg-white p-4 font-campton text-sm text-[#222021]">
            You&apos;re <strong>skipping the week of {formatDayLabel(weekStart, "monday")}</strong> — no meals, no charge.
          </div>
        )}

        {loading ? (
          <p className="font-campton text-[#868686] text-sm py-16 text-center" role="status">Loading your subscription…</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 [&>*]:min-w-0">
            {/* ── Plan + delivery preference ─────────────────────────────── */}
            <section className={cardClass} aria-labelledby="plan-heading">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <h2 id="plan-heading" className="font-recoleta text-[#222021] text-xl">
                    {subscription && !isCancelled ? "Your plan" : "Choose your plan"}
                  </h2>
                  <p className="font-campton text-[#868686] text-xs mt-1">Minimum 3 meals a week. Change or cancel any time before the cutoff.</p>
                </div>
                {subscription && (
                  <span className="rounded-full border border-[#FFD4B3] bg-[#FFE8D9] text-[#C24E12] font-campton text-xs font-medium px-3 py-1 capitalize">
                    {subscription.status.replace(/_/g, " ")} · {subscription.mealsPerWeek} meals/week · {deliveryPreferenceLabel(subscription.deliveryPreference)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5" role="radiogroup" aria-label="Meals per week">
                {plans.map((plan) => {
                  const active = mealsPerWeek === plan.mealsPerWeek;
                  return (
                    <button key={plan.mealsPerWeek} type="button" role="radio" aria-checked={active}
                      onClick={() => setMealsPerWeek(plan.mealsPerWeek)}
                      className={`text-left rounded-2xl border p-4 cursor-pointer transition-colors ${active ? "border-[#FF7C36] bg-[#FFF1E4] ring-2 ring-[#FF7C36]/20" : "border-[#E8D9C8] bg-white hover:border-[#FF7C36]"}`}>
                      <span className="font-recoleta text-[#222021] text-2xl">{plan.mealsPerWeek}</span>
                      <span className="font-campton text-[#868686] text-sm"> meals / week</span>
                      {plan.priceCents ? (
                        <span className="block font-campton text-[#222021] text-sm mt-1">
                          {formatCents(plan.priceCents)}/week
                          {plan.perMealCents ? <span className="text-[#868686]"> · {formatCents(plan.perMealCents)} per meal</span> : null}
                        </span>
                      ) : (
                        <span className="block font-campton text-[#868686] text-xs mt-1">Weekly price shown before you confirm</span>
                      )}
                      {plan.description && <span className="block font-campton text-[#868686] text-xs mt-1">{plan.description}</span>}
                    </button>
                  );
                })}
              </div>

              <h3 className="font-campton text-[#222021] text-sm font-semibold mb-2">Delivery preference</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4" role="radiogroup" aria-label="Delivery preference">
                {DELIVERY_PREFERENCES.map((pref) => {
                  const active = preference === pref.value;
                  return (
                    <button key={pref.value} type="button" role="radio" aria-checked={active}
                      onClick={() => setPreference(pref.value)}
                      className={`text-left rounded-2xl border p-4 cursor-pointer transition-colors ${active ? "border-[#FF7C36] bg-[#FFF1E4] ring-2 ring-[#FF7C36]/20" : "border-[#E8D9C8] bg-white hover:border-[#FF7C36]"}`}>
                      <span className="font-campton text-[#222021] text-sm font-semibold flex items-center gap-2">
                        {pref.label}{pref.value === "split" && <span className="text-[10px] uppercase tracking-wide text-[#FF7C36]">Default</span>}
                      </span>
                      <span className="block font-campton text-[#868686] text-xs mt-1">{pref.blurb}</span>
                    </button>
                  );
                })}
              </div>
              <p className="font-campton text-[#868686] text-sm mb-5">
                {mealsPerWeek} meals, {deliveryPreferenceLabel(preference).toLowerCase()}:
                {" "}<strong className="text-[#222021]">{split.monday} on Monday</strong>
                {split.thursday > 0 && <> and <strong className="text-[#222021]">{split.thursday} on Thursday</strong></>}.
                You can swap individual meals between days before the cutoff.
              </p>

              {authChecked && !auth ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Link href="/login" className={primaryBtn}>Log in to subscribe</Link>
                  <Link href="/signup" className={ghostBtn}>Create an account</Link>
                </div>
              ) : (
                <button type="button" onClick={handleCreateOrSave} disabled={busy === "plan"} className={primaryBtn}>
                  {busy === "plan" ? "Saving…" : subscription && !isCancelled ? "Save plan changes" : "Start subscription"}
                </button>
              )}
            </section>

            {/* ── Payment ────────────────────────────────────────────────── */}
            {auth && (
              <section className={cardClass} aria-labelledby="payment-heading">
                <h2 id="payment-heading" className="font-recoleta text-[#222021] text-xl mb-3">Payment</h2>
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 font-campton text-sm">
                  <span className="inline-flex items-center gap-2 text-[#222021]">
                    <CreditCard className="w-5 h-5 text-[#FF7C36]" />
                    {savedCard?.last4
                      ? <>{savedCard.brand ? `${savedCard.brand} ` : "Card "}•••• {savedCard.last4}
                          {savedCard.expMonth && savedCard.expYear
                            ? <span className="text-[#868686]"> · expires {String(savedCard.expMonth).padStart(2, "0")}/{savedCard.expYear}</span> : null}
                        </>
                      : <span className="text-[#868686]">No saved card yet — add one at checkout and tick “Save this card with Square”.</span>}
                  </span>
                  {subscription?.paymentStatus && (
                    <span className="text-[#868686]">Payment status:{" "}
                      <strong className={paymentAttention ? "text-red-700" : "text-[#222021]"}>
                        {subscription.paymentStatus.replace(/_/g, " ")}
                      </strong>
                    </span>
                  )}
                  {subscription?.nextChargeAt && !isPaused && !isCancelled && (
                    <span className="text-[#868686]">Next charge:{" "}
                      <strong className="text-[#222021]">
                        {new Date(subscription.nextChargeAt).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" })}
                      </strong>
                    </span>
                  )}
                </div>
                <p className="font-campton text-[#868686] text-xs mt-3">
                  Cards are vaulted by Square — FoodGenie only ever sees the brand and last 4 digits.
                  Your saved card is charged weekly after the Thursday cutoff.
                </p>
              </section>
            )}

            {/* ── Weekly meal selection ──────────────────────────────────── */}
            {auth && subscription && !isCancelled && (
              <section className={cardClass} aria-labelledby="week-heading">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
                  <div>
                    <h2 id="week-heading" className="font-recoleta text-[#222021] text-xl">
                      Meals for week of {formatDayLabel(weekStart, "monday")}
                    </h2>
                    <p className="font-campton text-[#868686] text-xs mt-1 inline-flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5" />
                      Deliveries {formatDayLabel(weekStart, "monday")} &amp; {formatDayLabel(weekStart, "thursday")}
                    </p>
                  </div>
                  {locked ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-100 text-gray-700 font-campton text-xs font-medium px-3 py-1">
                      <Lock className="w-3.5 h-3.5" /> Cutoff passed — selection locked
                    </span>
                  ) : cutoffMs !== null && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD4B3] bg-[#FFF1E4] text-[#C24E12] font-campton text-xs font-medium px-3 py-1">
                      <Timer className="w-3.5 h-3.5" /> Cutoff Thu 11:59pm · {formatCountdown(cutoffMs)}
                    </span>
                  )}
                </div>

                <p className="font-campton text-[#868686] text-sm mb-4 inline-flex items-start gap-2">
                  <Repeat className="w-4 h-4 mt-0.5 shrink-0 text-[#FF7C36]" />
                  {week?.autoRepeated
                    ? "We auto-repeated last week's meals for you — swap anything you like before the cutoff."
                    : "No picks by the cutoff? We'll auto-repeat last week's meals where they're still on the menu, so you never miss a delivery."}
                </p>

                <div className="flex items-center gap-3 mb-5">
                  <div className="flex-1 h-2.5 rounded-full bg-[#F7EDE1] overflow-hidden" aria-hidden="true">
                    <div className={`h-full rounded-full transition-all ${selectedTotal === planTotal ? "bg-green-500" : selectedTotal > planTotal ? "bg-red-500" : "bg-[#FF7C36]"}`}
                      style={{ width: `${Math.min(100, planTotal ? (selectedTotal / planTotal) * 100 : 0)}%` }} />
                  </div>
                  <p className="font-campton text-sm text-[#222021]" role="status">
                    <strong>{selectedTotal} of {planTotal}</strong> meals selected
                    {selectedTotal < planTotal && <span className="text-[#868686]"> — pick {planTotal - selectedTotal} more</span>}
                    {selectedTotal > planTotal && <span className="text-red-700"> — remove {selectedTotal - planTotal}</span>}
                    {selectedTotal === planTotal && <span className="text-green-700"> — that&apos;s your full plan ✓</span>}
                  </p>
                </div>

                {meals.length === 0 ? (
                  <p className="font-campton text-[#868686] text-sm py-8 text-center">
                    This week&apos;s menu hasn&apos;t been published yet. Check back soon — your auto-repeat
                    picks will be used if the cutoff arrives first.
                  </p>
                ) : (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                    {meals.map((meal) => {
                      const qty = selection[meal.mealId] ?? 0;
                      return (
                        <li key={meal.mealId} className={`flex items-center gap-3 rounded-2xl border p-3 ${qty > 0 ? "border-[#FF7C36] bg-[#FFF9F0]" : "border-[#F0E2D4] bg-white"}`}>
                          {meal.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={meal.image} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                          ) : (
                            <span className="w-14 h-14 rounded-xl bg-[#FFF1E4] shrink-0" aria-hidden="true" />
                          )}
                          <span className="flex-1 min-w-0">
                            <span className="block font-campton text-[#222021] text-sm font-semibold truncate">{meal.name}</span>
                            {meal.badge && <span className="inline-block rounded-full bg-[#FF7C36] text-white font-campton text-[10px] font-semibold px-2 py-0.5 mt-0.5">{meal.badge}</span>}
                            {meal.description && <span className="block font-campton text-[#868686] text-xs mt-0.5 line-clamp-2">{meal.description}</span>}
                            {meal.priceCents !== null && <span className="block font-campton text-[#868686] text-xs mt-0.5">{formatCents(meal.priceCents)}</span>}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <button type="button" aria-label={`Remove one ${meal.name}`} disabled={locked || qty === 0}
                              onClick={() => setSelection((s) => ({ ...s, [meal.mealId]: Math.max(0, qty - 1) }))}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E8D9C8] disabled:opacity-40 cursor-pointer hover:border-[#FF7C36]">
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-7 text-center font-campton text-sm font-semibold" aria-label={`${qty} selected`}>{qty}</span>
                            <button type="button" aria-label={`Add one ${meal.name}`} disabled={locked || selectedTotal >= planTotal}
                              onClick={() => setSelection((s) => ({ ...s, [meal.mealId]: qty + 1 }))}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#FF7C36] text-white disabled:opacity-40 cursor-pointer hover:bg-[#FF6B1F]">
                              <Plus className="w-4 h-4" />
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={handleSaveSelection}
                    disabled={locked || busy === "selection" || selectedTotal !== planTotal || !selectionDirty}
                    className={primaryBtn}>
                    <Check className="w-4 h-4" /> {busy === "selection" ? "Saving…" : "Save this week's meals"}
                  </button>
                  {selectedTotal !== planTotal && !locked && (
                    <span className="font-campton text-[#868686] text-xs">Your selection must add up to exactly {planTotal} meals.</span>
                  )}
                  {locked && <span className="font-campton text-[#868686] text-xs">This week is locked for prep — changes apply next week.</span>}
                </div>
              </section>
            )}

            {/* ── Assigned delivery days + swap ──────────────────────────── */}
            {auth && subscription && !isCancelled && assignments.length > 0 && (
              <section className={cardClass} aria-labelledby="days-heading">
                <h2 id="days-heading" className="font-recoleta text-[#222021] text-xl mb-1">Your delivery days</h2>
                <p className="font-campton text-[#868686] text-xs mb-4">
                  {week?.assignments.length ? "Assigned for this week." : "Preview based on your delivery preference — final assignment is confirmed at the cutoff."}
                  {!locked && " Swap any meal to the other day before the Thursday 11:59pm cutoff."}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {assignments.map((assigned) => (
                    <div key={assigned.day} className="rounded-2xl border border-[#F0E2D4] bg-[#FFF9F0] p-4">
                      <h3 className="font-campton text-[#222021] text-sm font-semibold mb-2">
                        {formatDayLabel(weekStart, assigned.day)}
                        <span className="text-[#868686] font-normal"> · {assigned.items.reduce((s, i) => s + i.quantity, 0)} meals</span>
                      </h3>
                      <ul className="grid gap-2">
                        {assigned.items.map((item) => (
                          <li key={`${assigned.day}-${item.mealId}`} className="flex items-center justify-between gap-2 font-campton text-sm">
                            <span className="text-[#222021] truncate">
                              {item.quantity} × {item.name ?? meals.find((m) => m.mealId === item.mealId)?.name ?? "Meal"}
                            </span>
                            <button type="button" disabled={locked || busy === `swap-${item.mealId}-${assigned.day}`}
                              onClick={() => handleSwap(item, assigned.day)}
                              aria-label={`Move ${item.name ?? "meal"} to ${assigned.day === "monday" ? "Thursday" : "Monday"}`}
                              className="inline-flex items-center gap-1 shrink-0 rounded-full border border-[#E8D9C8] bg-white px-3 py-1 text-xs hover:border-[#FF7C36] hover:text-[#FF7C36] disabled:opacity-40 cursor-pointer">
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              {assigned.day === "monday" ? "Move to Thu" : "Move to Mon"}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ── Manage ─────────────────────────────────────────────────── */}
            {auth && subscription && !isCancelled && (
              <section className={cardClass} aria-labelledby="manage-heading">
                <h2 id="manage-heading" className="font-recoleta text-[#222021] text-xl mb-3">Manage subscription</h2>
                <div className="flex flex-wrap gap-3">
                  {!week?.skipped && !isPaused && (
                    <button type="button" className={ghostBtn} onClick={() => setConfirm("skip")}>
                      <SkipForward className="w-4 h-4" /> Skip this week
                    </button>
                  )}
                  {isPaused ? (
                    <button type="button" className={primaryBtn} onClick={() => setConfirm("resume")}>
                      <Play className="w-4 h-4" /> Resume subscription
                    </button>
                  ) : (
                    <button type="button" className={ghostBtn} onClick={() => setConfirm("pause")}>
                      <Pause className="w-4 h-4" /> Pause subscription
                    </button>
                  )}
                  <button type="button" onClick={() => setConfirm("cancel")}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-red-200 hover:border-red-400 text-red-700 bg-white font-campton text-sm px-5 py-2.5 cursor-pointer">
                    <XCircle className="w-4 h-4" /> Cancel subscription
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {confirm && (
        <ConfirmDialog {...confirmCopy[confirm]} confirmLabel={confirmCopy[confirm].label}
          busy={busy === confirm} onCancel={() => setConfirm(null)}
          onConfirm={() => handleAction(confirm)} />
      )}
    </div>
  );
}
