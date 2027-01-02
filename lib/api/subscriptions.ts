import { http, unwrap } from "./http";

// ── Subscription + weekly batching API ──────────────────────────────────────
// Contract (backend built in parallel; follow exactly):
//   GET    /subscriptions/plans
//   GET    /subscriptions/me
//   POST   /subscriptions                       { mealsPerWeek, deliveryPreference }
//   PATCH  /subscriptions/:id
//   POST   /subscriptions/:id/pause|resume|skip|cancel
//   GET    /subscriptions/me/week?weekStart=YYYY-MM-DD
//   PUT    /subscriptions/me/week/selection     { weekStart, items: [{ mealId, quantity }] }
//   POST   /subscriptions/me/week/swap          { weekStart, mealId, fromDay, toDay, quantity }
//   GET    /subscriptions/admin/prep?weekStart=YYYY-MM-DD
//   POST   /subscriptions/admin/run-weekly-cycle
// Parsing is defensive (bare vs wrapped, populated refs, field variants) and
// reads degrade gracefully when an endpoint is not deployed yet: plans fall
// back to the known tiers, "me" reads as no subscription, week falls back to
// the published weekly menu in the UI. Money is integer cents (CAD).

export type DeliveryPreference = "split" | "monday" | "thursday";
export type DeliveryDay = "monday" | "thursday";

export const DELIVERY_PREFERENCES: { value: DeliveryPreference; label: string; blurb: string }[] = [
  { value: "split", label: "Split Mon + Thu", blurb: "Meals split across Monday and Thursday (default)" },
  { value: "monday", label: "All Monday", blurb: "Every meal in one Monday delivery" },
  { value: "thursday", label: "All Thursday", blurb: "Every meal in one Thursday delivery" },
];

export function normalizeDeliveryPreference(raw: unknown): DeliveryPreference {
  const v = String(raw ?? "").toLowerCase();
  if (v === "monday" || v === "all_monday" || v === "all-monday") return "monday";
  if (v === "thursday" || v === "all_thursday" || v === "all-thursday") return "thursday";
  return "split";
}
export function deliveryPreferenceLabel(pref: DeliveryPreference): string {
  return DELIVERY_PREFERENCES.find((p) => p.value === pref)?.label ?? "Split Mon + Thu";
}
/** Split preview: Monday gets the extra meal on odd plans. */
export function splitCounts(mealsPerWeek: number, pref: DeliveryPreference) {
  const n = Math.max(0, Math.floor(mealsPerWeek) || 0);
  if (pref === "monday") return { monday: n, thursday: 0 };
  if (pref === "thursday") return { monday: 0, thursday: n };
  return { monday: Math.ceil(n / 2), thursday: Math.floor(n / 2) };
}
function asList(data: any, ...keys: string[]): any[] {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  if (Array.isArray(data?.data)) return data.data;
  return [];
}
export function isMissingEndpoint(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\(404\)|\(405\)|not found|cannot (get|post|put|patch)/i.test(msg);
}
function idOf(ref: any): string {
  if (!ref) return "";
  if (typeof ref === "string") return ref;
  return String(ref._id ?? ref.id ?? "");
}

// ── Plans ────────────────────────────────────────────────────────────────────
export interface SubscriptionPlan {
  mealsPerWeek: number; name: string;
  priceCents: number | null; perMealCents: number | null;
  description?: string; raw: any;
}
export const FALLBACK_PLANS: SubscriptionPlan[] = [3, 5, 8].map((n) => ({
  mealsPerWeek: n, name: `${n} meals / week`, priceCents: null, perMealCents: null, raw: null,
}));
export function normalizePlan(raw: any): SubscriptionPlan | null {
  const meals = Number(raw?.mealsPerWeek ?? raw?.meals ?? raw?.tier ?? raw?.quantity ?? NaN);
  if (!Number.isFinite(meals) || meals < 3) return null;
  const cents = (v: any) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
  const priceCents = cents(raw?.priceCents ?? raw?.weeklyPriceCents ?? raw?.price ?? raw?.amountCents);
  return {
    mealsPerWeek: Math.floor(meals),
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : `${Math.floor(meals)} meals / week`,
    priceCents,
    perMealCents: cents(raw?.perMealCents ?? raw?.pricePerMealCents) ?? (priceCents ? Math.round(priceCents / meals) : null),
    description: typeof raw?.description === "string" ? raw.description : undefined,
    raw,
  };
}
export async function getSubscriptionPlans(): Promise<{ plans: SubscriptionPlan[]; fromFallback: boolean }> {
  try {
    const data = unwrap(await http("/subscriptions/plans"));
    const plans = asList(data, "plans", "tiers").map(normalizePlan)
      .filter((p): p is SubscriptionPlan => p !== null)
      .sort((a, b) => a.mealsPerWeek - b.mealsPerWeek);
    return plans.length ? { plans, fromFallback: false } : { plans: FALLBACK_PLANS, fromFallback: true };
  } catch { return { plans: FALLBACK_PLANS, fromFallback: true }; }
}

// ── My subscription ──────────────────────────────────────────────────────────
export interface SavedCardSummary { brand: string | null; last4: string | null; expMonth: number | null; expYear: number | null }
export interface MySubscription {
  id: string; status: string; mealsPerWeek: number;
  deliveryPreference: DeliveryPreference; paymentStatus: string | null;
  savedCard: SavedCardSummary | null; nextChargeAt?: string; currentPeriodEnd?: string;
  skippedWeekStarts: string[];
  dunning: { attempts?: number; nextRetryAt?: string; message?: string } | null;
  raw: any;
}
function normalizeCard(raw: any): SavedCardSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const last4 = raw.last4 ?? raw.lastFour ?? null;
  if (!last4 && !raw.brand) return null;
  return { brand: raw.brand ?? null, last4: last4 ? String(last4) : null,
    expMonth: raw.expMonth ?? raw.expiryMonth ?? null, expYear: raw.expYear ?? raw.expiryYear ?? null };
}
export function normalizeSubscription(raw: any): MySubscription | null {
  const sub = raw?.subscription ?? raw;
  if (!sub || typeof sub !== "object") return null;
  const id = String(sub._id ?? sub.id ?? "");
  const meals = Number(sub.mealsPerWeek ?? sub.meals ?? sub.plan?.mealsPerWeek ?? NaN);
  if (!id && !Number.isFinite(meals)) return null;
  const d = sub.dunning ?? sub.paymentFailure ?? null;
  return {
    id, status: String(sub.status ?? "active").toLowerCase(),
    mealsPerWeek: Number.isFinite(meals) ? Math.floor(meals) : 3,
    deliveryPreference: normalizeDeliveryPreference(sub.deliveryPreference ?? sub.deliveryDay ?? sub.preference),
    paymentStatus: sub.paymentStatus ? String(sub.paymentStatus).toLowerCase() : null,
    savedCard: normalizeCard(sub.savedCard ?? sub.card ?? sub.paymentMethod),
    nextChargeAt: sub.nextChargeAt ?? sub.nextBillingDate ?? sub.nextChargeDate ?? undefined,
    currentPeriodEnd: sub.currentPeriodEnd ?? undefined,
    skippedWeekStarts: asList(sub.skippedWeeks ?? sub.skips, "weeks")
      .map((w: any) => String(typeof w === "string" ? w : w?.weekStart ?? w?.weekStartDate ?? "")).filter(Boolean),
    dunning: d ? { attempts: d.attempts ?? d.attemptCount, nextRetryAt: d.nextRetryAt ?? d.nextRetry, message: d.message ?? d.reason } : null,
    raw: sub,
  };
}
export function needsPaymentAttention(sub: MySubscription | null): boolean {
  if (!sub) return false;
  return !!sub.dunning || sub.status === "past_due" ||
    ["failed", "past_due", "unpaid", "payment_failed"].includes(sub.paymentStatus ?? "");
}
export async function getMySubscription(): Promise<{ subscription: MySubscription | null; unavailable: boolean }> {
  try {
    const data = unwrap(await http("/subscriptions/me"));
    const list = asList(data, "subscriptions");
    return { subscription: normalizeSubscription(list.length ? list[0] : data), unavailable: false };
  } catch (err) {
    if (isMissingEndpoint(err)) return { subscription: null, unavailable: true };
    throw err;
  }
}
export async function createSubscription(input: { mealsPerWeek: number; deliveryPreference: DeliveryPreference }) {
  return normalizeSubscription(unwrap(await http("/subscriptions", { method: "POST", body: JSON.stringify(input) })));
}
export async function updateSubscription(id: string, patch: { mealsPerWeek?: number; deliveryPreference?: DeliveryPreference }) {
  return normalizeSubscription(unwrap(await http(`/subscriptions/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) })));
}
export type SubscriptionAction = "pause" | "resume" | "skip" | "cancel";
export async function subscriptionAction(id: string, action: SubscriptionAction, body?: Record<string, any>) {
  return normalizeSubscription(unwrap(await http(`/subscriptions/${encodeURIComponent(id)}/${action}`,
    { method: "POST", body: JSON.stringify(body ?? {}) })));
}
export const getMySubscriptions = async () => (await getMySubscription()).subscription;
export const pauseSubscription = (id: string) => subscriptionAction(id, "pause");
export const resumeSubscription = (id: string) => subscriptionAction(id, "resume");
export const cancelSubscription = (id: string) => subscriptionAction(id, "cancel");

// ── Week dates / cutoff (Mon + Thu delivery, Thu 23:59 cutoff before) ───────
export function toDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function parseDateKey(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
export function mondayOfDate(d: Date): Date {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}
export function addDaysToKey(weekStart: string, days: number): string {
  const d = parseDateKey(weekStart);
  if (!d) return weekStart;
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}
export function cutoffForWeek(weekStart: string): Date {
  const monday = parseDateKey(weekStart) ?? mondayOfDate(new Date());
  const cutoff = new Date(monday);
  cutoff.setDate(monday.getDate() - 4);
  cutoff.setHours(23, 59, 59, 999);
  return cutoff;
}
/** Earliest delivery week whose Thursday cutoff has not passed. */
export function nextSelectableWeekStart(now: Date = new Date()): string {
  const monday = mondayOfDate(now);
  monday.setDate(monday.getDate() + 7);
  if (now > cutoffForWeek(toDateKey(monday))) monday.setDate(monday.getDate() + 7);
  return toDateKey(monday);
}
export function formatCountdown(ms: number): string {
  if (ms <= 0) return "closed";
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440), hours = Math.floor((mins % 1440) / 60), m = mins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${m}m left`;
  return `${Math.max(1, m)}m left`;
}
export function formatDayLabel(weekStart: string, day: DeliveryDay): string {
  const d = parseDateKey(day === "monday" ? weekStart : addDaysToKey(weekStart, 3));
  return d ? d.toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" })
           : day === "monday" ? "Monday" : "Thursday";
}

// ── My week ──────────────────────────────────────────────────────────────────
export interface WeekMeal { mealId: string; name: string; description?: string; priceCents: number | null; image?: string; badge?: string }
export interface SelectionItem { mealId: string; quantity: number }
export interface AssignedItem extends SelectionItem { name?: string }
export interface AssignedDay { day: DeliveryDay; date?: string; items: AssignedItem[] }
export interface MyWeek {
  weekStart: string; cutoffAt: string; locked: boolean; skipped: boolean;
  autoRepeated: boolean; meals: WeekMeal[]; selection: SelectionItem[];
  assignments: AssignedDay[]; raw: any;
}
export function normalizeWeekMeal(raw: any): WeekMeal | null {
  const meal = raw?.meal && typeof raw.meal === "object" ? raw.meal : raw;
  const mealId = idOf(raw?.meal ?? raw?.mealId ?? meal);
  if (!mealId) return null;
  const cents = Number(raw?.specialPriceCents ?? meal?.priceCents ?? meal?.price ?? raw?.priceCents ?? NaN);
  return { mealId, name: meal?.name ?? raw?.name ?? "Meal",
    description: meal?.description ?? raw?.description ?? undefined,
    priceCents: Number.isFinite(cents) ? Math.round(cents) : null,
    image: meal?.image ?? meal?.imageUrl ?? raw?.image ?? undefined,
    badge: raw?.badge ?? meal?.special?.badge ?? undefined };
}
function normalizeSelection(raw: any): SelectionItem[] {
  const byMeal = new Map<string, number>();
  for (const entry of asList(raw, "items", "selection", "meals")) {
    const mealId = idOf(entry?.meal ?? entry?.mealId ?? entry);
    const quantity = Math.floor(Number(entry?.quantity ?? entry?.qty ?? 1));
    if (mealId && quantity > 0) byMeal.set(mealId, (byMeal.get(mealId) ?? 0) + quantity);
  }
  return [...byMeal.entries()].map(([mealId, quantity]) => ({ mealId, quantity }));
}
function normalizeDay(value: unknown): DeliveryDay | null {
  const v = String(value ?? "").toLowerCase();
  if (v.startsWith("mon")) return "monday";
  if (v.startsWith("thu")) return "thursday";
  return null;
}
export function normalizeAssignments(rawWeek: any, weekStart: string): AssignedDay[] {
  const source = rawWeek?.assignments ?? rawWeek?.deliveries ?? rawWeek?.deliveryDays ?? rawWeek?.batches;
  const byDay = new Map<DeliveryDay, AssignedDay>();
  const ensure = (day: DeliveryDay, date?: string) => {
    if (!byDay.has(day)) byDay.set(day, { day, date: date ?? (day === "monday" ? weekStart : addDaysToKey(weekStart, 3)), items: [] });
    return byDay.get(day)!;
  };
  for (const entry of asList(source, "days")) {
    const day = normalizeDay(entry?.day ?? entry?.deliveryDay ?? entry?.weekday);
    if (!day) continue;
    if (entry?.items || entry?.meals) {
      const target = ensure(day, entry?.date ?? entry?.deliveryDate);
      for (const item of normalizeSelection(entry.items ?? entry.meals)) {
        const src = asList(entry.items ?? entry.meals, "items").find((i: any) => idOf(i?.meal ?? i?.mealId ?? i) === item.mealId);
        target.items.push({ ...item, name: src?.meal?.name ?? src?.name });
      }
    } else {
      const mealId = idOf(entry?.meal ?? entry?.mealId ?? entry);
      if (mealId) ensure(day, entry?.date).items.push({
        mealId, quantity: Math.max(1, Math.floor(Number(entry?.quantity ?? 1))),
        name: entry?.meal?.name ?? entry?.name });
    }
  }
  return (["monday", "thursday"] as DeliveryDay[]).filter((d) => byDay.has(d)).map((d) => byDay.get(d)!);
}
export function normalizeMyWeek(raw: any, requestedWeekStart: string): MyWeek {
  const week = raw?.week ?? raw ?? {};
  const weekStart = String(week.weekStart ?? week.weekStartDate ?? requestedWeekStart).slice(0, 10);
  const cutoffRaw = week.cutoffAt ?? week.cutoffDate ?? week.cutoff ?? null;
  const cutoffAt = cutoffRaw ? new Date(cutoffRaw).toISOString() : cutoffForWeek(weekStart).toISOString();
  return {
    weekStart, cutoffAt,
    locked: week.locked === true || week.isLocked === true || week.status === "locked" || Date.now() > new Date(cutoffAt).getTime(),
    skipped: week.skipped === true || week.status === "skipped",
    autoRepeated: week.autoRepeated === true || week.autoRepeat === true ||
      week.selectionSource === "auto-repeat" || week.source === "auto-repeat",
    meals: asList(week.menu ?? week.meals ?? week.availableMeals, "meals", "availableMeals", "items")
      .map(normalizeWeekMeal).filter((m): m is WeekMeal => m !== null),
    selection: normalizeSelection(week.selection ?? week.selectedMeals ?? week.items),
    assignments: normalizeAssignments(week, weekStart),
    raw: week,
  };
}
export async function getMyWeek(weekStart: string): Promise<{ week: MyWeek | null; unavailable: boolean }> {
  try {
    const data = unwrap(await http(`/subscriptions/me/week?weekStart=${encodeURIComponent(weekStart)}`));
    return { week: normalizeMyWeek(data, weekStart), unavailable: false };
  } catch (err) {
    if (isMissingEndpoint(err)) return { week: null, unavailable: true };
    throw err;
  }
}
export async function saveWeekSelection(weekStart: string, items: SelectionItem[]): Promise<MyWeek | null> {
  const data = unwrap(await http("/subscriptions/me/week/selection", {
    method: "PUT", body: JSON.stringify({ weekStart, items: items.filter((i) => i.quantity > 0) }) }));
  return data && typeof data === "object" ? normalizeMyWeek(data, weekStart) : null;
}
export async function swapWeekItem(input: { weekStart: string; mealId: string; fromDay: DeliveryDay; toDay: DeliveryDay; quantity: number }): Promise<MyWeek | null> {
  const data = unwrap(await http("/subscriptions/me/week/swap", { method: "POST", body: JSON.stringify(input) }));
  return data && typeof data === "object" ? normalizeMyWeek(data, input.weekStart) : null;
}
export const selectMeals = (_id: string, data: { weekStart: string; items: SelectionItem[] }) =>
  saveWeekSelection(data.weekStart, data.items);

// ── Admin prep ───────────────────────────────────────────────────────────────
export interface PrepAllocation { customerName: string; email?: string; quantity: number; subscriptionId?: string }
export interface PrepDish { mealId: string; name: string; quantity: number; allocations: PrepAllocation[] }
export interface PrepDay { day: DeliveryDay; date?: string; totalMeals: number; capacity: number | null; dishes: PrepDish[] }
export interface AdminPrep { weekStart: string; days: PrepDay[]; totalMeals: number; raw: any }

function normalizeAllocation(raw: any): PrepAllocation {
  const customer = raw?.customer ?? raw?.user ?? raw;
  return { customerName: customer?.name ?? raw?.customerName ?? customer?.email ?? raw?.email ?? "Customer",
    email: customer?.email ?? raw?.email ?? undefined,
    quantity: Math.max(0, Math.floor(Number(raw?.quantity ?? raw?.qty ?? 0))),
    subscriptionId: idOf(raw?.subscription ?? raw?.subscriptionId) || undefined };
}
function normalizeDish(raw: any): PrepDish | null {
  const mealId = idOf(raw?.meal ?? raw?.mealId ?? raw);
  const name = raw?.meal?.name ?? raw?.name ?? raw?.mealName;
  if (!mealId && !name) return null;
  const allocations = asList(raw?.allocations ?? raw?.customers ?? raw?.orders, "allocations", "customers")
    .map(normalizeAllocation).filter((a) => a.quantity > 0);
  const quantity = Math.floor(Number(raw?.quantity ?? raw?.total ?? raw?.count ??
    allocations.reduce((s, a) => s + a.quantity, 0)));
  return { mealId: mealId || String(name), name: name ?? "Meal", quantity, allocations };
}
function capacityFor(raw: any, day: DeliveryDay): number | null {
  const cap = raw?.capacity ?? raw?.capacities;
  const value = typeof cap === "number" ? cap : cap?.[day] ?? cap?.[`${day}Capacity`] ?? raw?.[`${day}Capacity`] ?? raw?.capacityPerDay;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}
export function normalizeAdminPrep(raw: any, requestedWeekStart: string): AdminPrep {
  const prep = raw?.prep ?? raw ?? {};
  const weekStart = String(prep.weekStart ?? prep.weekStartDate ?? requestedWeekStart).slice(0, 10);
  const byDay = new Map<DeliveryDay, PrepDay>();
  const ensure = (day: DeliveryDay, date?: string, capacity?: number | null): PrepDay => {
    if (!byDay.has(day)) byDay.set(day, { day,
      date: date ?? (day === "monday" ? weekStart : addDaysToKey(weekStart, 3)),
      totalMeals: 0, capacity: capacity ?? capacityFor(prep, day), dishes: [] });
    return byDay.get(day)!;
  };
  const addDish = (day: DeliveryDay, dish: PrepDish) => {
    const target = ensure(day);
    const existing = target.dishes.find((d) => d.mealId === dish.mealId);
    if (existing) { existing.quantity += dish.quantity; existing.allocations.push(...dish.allocations); }
    else target.dishes.push(dish);
  };
  const dayEntries: any[] = [
    ...asList(prep.days ?? prep.batches ?? prep.groups, "days"),
    ...(["monday", "thursday"] as DeliveryDay[])
      .filter((d) => prep[d] && typeof prep[d] === "object")
      .map((d) => ({ day: d, ...(Array.isArray(prep[d]) ? { dishes: prep[d] } : prep[d]) })),
  ];
  for (const entry of dayEntries) {
    const day = normalizeDay(entry?.day ?? entry?.deliveryDay);
    if (!day) continue;
    const cap = Number(entry?.capacity);
    ensure(day, entry?.date ?? entry?.deliveryDate, Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : undefined);
    const dishes = asList(entry?.dishes ?? entry?.items ?? entry?.meals, "dishes", "items");
    if (dishes.length) dishes.forEach((r: any) => { const dish = normalizeDish(r); if (dish) addDish(day, dish); });
    else if (entry?.meal || entry?.mealId) { const dish = normalizeDish(entry); if (dish) addDish(day, dish); }
  }
  if (byDay.size === 0) {
    for (const entry of asList(prep.items ?? prep.allocations, "items")) {
      const day = normalizeDay(entry?.day ?? entry?.deliveryDay);
      const dish = day ? normalizeDish(entry) : null;
      if (day && dish) addDish(day, dish);
    }
  }
  const days = (["monday", "thursday"] as DeliveryDay[]).map((day) => {
    const d = ensure(day);
    d.dishes.sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
    d.totalMeals = d.dishes.reduce((s, dish) => s + dish.quantity, 0);
    return d;
  });
  return { weekStart, days, totalMeals: days.reduce((s, d) => s + d.totalMeals, 0), raw: prep };
}
export async function getAdminPrep(weekStart: string): Promise<{ prep: AdminPrep | null; unavailable: boolean }> {
  try {
    const data = unwrap(await http(`/subscriptions/admin/prep?weekStart=${encodeURIComponent(weekStart)}`));
    return { prep: normalizeAdminPrep(data, weekStart), unavailable: false };
  } catch (err) {
    if (isMissingEndpoint(err)) return { prep: null, unavailable: true };
    throw err;
  }
}
export async function runWeeklyCycle(weekStart?: string): Promise<{ message: string; raw: any }> {
  const data = unwrap(await http("/subscriptions/admin/run-weekly-cycle", {
    method: "POST", body: JSON.stringify(weekStart ? { weekStart } : {}) }));
  const summary = data?.summary ?? data ?? {};
  const parts: string[] = [];
  const pick = (label: string, ...keys: string[]) => {
    for (const k of keys) if (summary?.[k] != null) { parts.push(`${label}: ${summary[k]}`); return; }
  };
  pick("Subscriptions processed", "processed", "subscriptionsProcessed", "subscriptions");
  pick("Auto-repeated", "autoRepeated", "repeated");
  pick("Charged", "charged", "chargesSucceeded", "paid");
  pick("Payment failures", "failed", "paymentFailures", "chargesFailed");
  pick("Skipped", "skipped");
  return { message: parts.length ? parts.join(" · ") : "Weekly cycle ran. Prep counts below are refreshed.", raw: data };
}
