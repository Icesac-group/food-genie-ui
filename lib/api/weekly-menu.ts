import { http, unwrap } from "./http";
import { asArray } from "./admin";

// ── Weekly menu API ──────────────────────────────────────────────────────────
// New backend contract (BE PR #11): a weekly menu has title,
// status draft|published, cutoffDate, publishedAt and
// specials [{ meal, specialPriceCents, badge, description, image }].
// Public endpoints only return published menus; GET /weekly-menu/admin/all
// includes drafts; PATCH /weekly-menu/:id/publish { published } toggles.
// Parsing stays defensive for the old shape (weekStartDate/weekEndDate/
// availableMeals/weekNumber/year/description/isActive, no specials): an old
// menu with isActive !== false reads as published, isActive === false as draft.

export type WeeklyMenuStatus = "draft" | "published";

export interface WeeklySpecial {
  mealId: string;
  /** Populated meal object when the backend sends one, else null. */
  meal: any | null;
  specialPriceCents: number;
  badge: string;
  description?: string;
  image?: string;
}

export interface WeeklyMenu {
  _id: string;
  title?: string;
  status: WeeklyMenuStatus;
  weekStartDate?: string;
  weekEndDate?: string;
  weekNumber?: number;
  year?: number;
  description?: string;
  cutoffDate?: string;
  publishedAt?: string;
  /** Meal ids on the menu (populated objects are reduced to ids here). */
  availableMealIds: string[];
  specials: WeeklySpecial[];
  raw: any;
}

export const DEFAULT_SPECIAL_BADGE = "Weekly Special";

function idOf(ref: any): string {
  if (!ref) return "";
  if (typeof ref === "string") return ref;
  return String(ref._id ?? ref.id ?? "");
}

export function normalizeSpecial(raw: any): WeeklySpecial | null {
  const mealRef = raw?.meal ?? raw?.mealId;
  const mealId = idOf(mealRef);
  if (!mealId) return null;
  const cents = Number(raw?.specialPriceCents ?? raw?.specialPrice ?? raw?.price ?? NaN);
  return {
    mealId,
    meal: mealRef && typeof mealRef === "object" ? mealRef : null,
    specialPriceCents: Number.isFinite(cents) ? Math.round(cents) : 0,
    badge: typeof raw?.badge === "string" && raw.badge.trim() ? raw.badge.trim() : DEFAULT_SPECIAL_BADGE,
    description: typeof raw?.description === "string" && raw.description.trim() ? raw.description : undefined,
    image: raw?.image ?? raw?.imageUrl ?? undefined,
  };
}

export function normalizeWeeklyMenu(raw: any): WeeklyMenu {
  const status: WeeklyMenuStatus =
    raw?.status === "draft" || raw?.status === "published"
      ? raw.status
      : raw?.isActive === false
        ? "draft"
        : "published";
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    title: typeof raw?.title === "string" && raw.title.trim() ? raw.title.trim() : undefined,
    status,
    weekStartDate: raw?.weekStartDate ?? raw?.startDate ?? raw?.weekStart,
    weekEndDate: raw?.weekEndDate ?? raw?.endDate ?? raw?.weekEnd,
    weekNumber: raw?.weekNumber != null ? Number(raw.weekNumber) : undefined,
    year: raw?.year != null ? Number(raw.year) : undefined,
    description: raw?.description ?? undefined,
    cutoffDate: raw?.cutoffDate ?? raw?.orderCutoffDate ?? raw?.cutoff ?? undefined,
    publishedAt: raw?.publishedAt ?? undefined,
    availableMealIds: asArray(raw?.availableMeals ?? raw?.meals).map(idOf).filter(Boolean),
    specials: asArray(raw?.specials)
      .map(normalizeSpecial)
      .filter((s): s is WeeklySpecial => s !== null),
    raw,
  };
}

// ── Week date helpers (local time, Monday-start weeks) ──────────────────────

function parseLocalDate(value: string): Date | null {
  // "2027-01-04" or an ISO instant. Date-only strings must not shift a day
  // across timezones, so build them from parts in local time.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (m && value.length === 10) return new Date(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toDateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateTimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${toDateInputValue(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Monday (local midnight) of the week containing `value`, or null. */
export function mondayOf(value: string | Date): Date | null {
  const d = value instanceof Date ? new Date(value) : parseLocalDate(value);
  if (!d || Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/** ISO-8601 week number + week-year for a Monday. */
export function isoWeek(monday: Date): { weekNumber: number; year: number } {
  // Thursday of this week decides the ISO year.
  const thursday = addDays(monday, 3);
  const year = thursday.getFullYear();
  const jan1 = new Date(year, 0, 1);
  const firstThursday = addDays(jan1, (4 - jan1.getDay() + 7) % 7);
  const weekNumber = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return { weekNumber, year };
}

/** Default order cutoff: Thursday 23:59 before the menu week starts. */
export function defaultCutoff(monday: Date): Date {
  const cutoff = addDays(monday, -4); // Monday - 4 days = previous Thursday
  cutoff.setHours(23, 59, 0, 0);
  return cutoff;
}

export interface WeekFields {
  weekStartDate: string; // Monday, YYYY-MM-DD
  weekEndDate: string; // Sunday, YYYY-MM-DD
  weekNumber: number;
  year: number;
  cutoffDate: string; // ISO instant
}

/** Derive end date / week number / year / default cutoff from a picked day. */
export function weekFieldsFor(picked: string): WeekFields | null {
  const monday = mondayOf(picked);
  if (!monday) return null;
  const { weekNumber, year } = isoWeek(monday);
  return {
    weekStartDate: toDateInputValue(monday),
    weekEndDate: toDateInputValue(addDays(monday, 6)),
    weekNumber,
    year,
    cutoffDate: defaultCutoff(monday).toISOString(),
  };
}

// ── Payload ──────────────────────────────────────────────────────────────────

export interface WeeklyMenuInput {
  title?: string;
  weekStartDate: string;
  description?: string;
  cutoffDate?: string; // ISO instant; defaults to Thursday 23:59 before
  availableMealIds: string[];
  specials: WeeklySpecial[];
  status?: WeeklyMenuStatus;
}

export function buildWeeklyMenuPayload(input: WeeklyMenuInput): Record<string, any> {
  const fields = weekFieldsFor(input.weekStartDate);
  if (!fields) throw new Error("Pick a valid week start date.");
  return {
    title: input.title?.trim() || undefined,
    status: input.status ?? "draft",
    weekStartDate: fields.weekStartDate,
    weekEndDate: fields.weekEndDate,
    weekNumber: fields.weekNumber,
    year: fields.year,
    description: input.description?.trim() || undefined,
    cutoffDate: input.cutoffDate || fields.cutoffDate,
    availableMeals: [...input.availableMealIds],
    specials: input.specials.map((s) => ({
      meal: s.mealId,
      specialPriceCents: Math.round(s.specialPriceCents),
      badge: s.badge?.trim() || DEFAULT_SPECIAL_BADGE,
      ...(s.description ? { description: s.description } : {}),
      ...(s.image ? { image: s.image } : {}),
    })),
  };
}

/**
 * Older backends validate DTOs with a whitelist and reject the new fields
 * ("property title should not exist"). Only then, retry once with the old
 * shape so the menu itself still saves; specials/publish need the new BE.
 */
async function withOldShapeFallback<T>(
  payload: Record<string, any>,
  send: (body: Record<string, any>) => Promise<T>
): Promise<T> {
  try {
    return await send(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (!/should not exist/.test(message)) throw err;
    const { title, status, cutoffDate, specials, ...oldShape } = payload;
    return send({ ...oldShape, isActive: status !== "draft" });
  }
}

// ── API calls ────────────────────────────────────────────────────────────────

/** Admin list including drafts; falls back to the public list on old BE. */
export async function listAdminWeeklyMenus(): Promise<WeeklyMenu[]> {
  try {
    const data = unwrap(await http("/weekly-menu/admin/all"));
    return asArray(data, "menus", "weeklyMenus").map(normalizeWeeklyMenu);
  } catch (err) {
    if (err instanceof Error && /\(404\)/.test(err.message)) {
      const data = unwrap(await http("/weekly-menu"));
      return asArray(data, "menus", "weeklyMenus").map(normalizeWeeklyMenu);
    }
    throw err;
  }
}

export async function createWeeklyMenu(input: WeeklyMenuInput): Promise<WeeklyMenu> {
  const payload = buildWeeklyMenuPayload(input);
  const data = await withOldShapeFallback(payload, async (body) =>
    unwrap(await http("/weekly-menu", { method: "POST", body: JSON.stringify(body) }))
  );
  return normalizeWeeklyMenu(data?.menu ?? data?.weeklyMenu ?? data);
}

export async function updateWeeklyMenu(id: string, input: WeeklyMenuInput): Promise<WeeklyMenu> {
  const payload = buildWeeklyMenuPayload(input);
  const data = await withOldShapeFallback(payload, async (body) => {
    try {
      return unwrap(
        await http(`/weekly-menu/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify(body),
        })
      );
    } catch (err) {
      // Some deployments expose PATCH instead of PUT for updates.
      if (err instanceof Error && /\((404|405)\)/.test(err.message)) {
        return unwrap(
          await http(`/weekly-menu/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          })
        );
      }
      throw err;
    }
  });
  return normalizeWeeklyMenu(data?.menu ?? data?.weeklyMenu ?? data);
}

export async function deleteWeeklyMenu(id: string): Promise<void> {
  await http(`/weekly-menu/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function publishWeeklyMenu(id: string, published: boolean): Promise<WeeklyMenu | null> {
  const data = unwrap(
    await http(`/weekly-menu/${encodeURIComponent(id)}/publish`, {
      method: "PATCH",
      body: JSON.stringify({ published }),
    })
  );
  const menu = data?.menu ?? data?.weeklyMenu ?? data;
  return menu && (menu._id || menu.id) ? normalizeWeeklyMenu(menu) : null;
}
