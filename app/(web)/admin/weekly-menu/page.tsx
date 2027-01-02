"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays, Check, Eye, EyeOff, Pencil, Plus, Search, Sparkles, Trash2, X,
} from "lucide-react";
import {
  AdminMeal, errorMessage, formatCents, formatDate, formatDateTime, listAdminMeals,
} from "@/lib/api/admin";
import {
  DEFAULT_SPECIAL_BADGE, WeeklyMenu, WeeklySpecial, addDays, createWeeklyMenu,
  defaultCutoff, deleteWeeklyMenu, isoWeek, listAdminWeeklyMenus, mondayOf,
  publishWeeklyMenu, toDateInputValue, toDateTimeLocalValue, updateWeeklyMenu,
} from "@/lib/api/weekly-menu";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, adminInputClass,
} from "@/components/PageLayout/Admin/admin-ui";

interface SpecialDraft {
  enabled: boolean;
  priceDollars: string;
  badge: string;
  description: string;
  image?: string;
}

interface FormState {
  id: string | null; // null = creating
  title: string;
  weekStart: string; // YYYY-MM-DD, always a Monday
  cutoffLocal: string; // datetime-local value
  cutoffTouched: boolean;
  description: string;
  selectedMealIds: string[];
  specials: Record<string, SpecialDraft>;
  status: "draft" | "published";
}

function nextMonday(): Date {
  const monday = mondayOf(new Date()) ?? new Date();
  return addDays(monday, 7);
}

function blankForm(): FormState {
  const monday = nextMonday();
  return {
    id: null,
    title: "",
    weekStart: toDateInputValue(monday),
    cutoffLocal: toDateTimeLocalValue(defaultCutoff(monday)),
    cutoffTouched: false,
    description: "",
    selectedMealIds: [],
    specials: {},
    status: "draft",
  };
}

function formFromMenu(menu: WeeklyMenu): FormState {
  const monday = menu.weekStartDate ? mondayOf(menu.weekStartDate) : null;
  const weekStart = monday ? toDateInputValue(monday) : toDateInputValue(nextMonday());
  const defaultCutoffLocal = monday ? toDateTimeLocalValue(defaultCutoff(monday)) : "";
  const cutoffLocal = menu.cutoffDate
    ? toDateTimeLocalValue(new Date(menu.cutoffDate))
    : defaultCutoffLocal;
  const specials: Record<string, SpecialDraft> = {};
  for (const special of menu.specials) {
    specials[special.mealId] = {
      enabled: true,
      priceDollars: (special.specialPriceCents / 100).toFixed(2),
      badge: special.badge,
      description: special.description ?? "",
      image: special.image,
    };
  }
  const selectedMealIds = [...menu.availableMealIds];
  for (const special of menu.specials) {
    if (!selectedMealIds.includes(special.mealId)) selectedMealIds.push(special.mealId);
  }
  return {
    id: menu._id,
    title: menu.title ?? "",
    weekStart,
    cutoffLocal,
    // A cutoff that differs from the default was set deliberately; keep it
    // when the week changes. A default cutoff follows the week.
    cutoffTouched: cutoffLocal !== defaultCutoffLocal,
    description: menu.description ?? "",
    selectedMealIds,
    specials,
    status: menu.status,
  };
}

function MenuStatusBadge({ status }: { status: "draft" | "published" }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-campton text-xs font-medium ${
        status === "published"
          ? "bg-green-100 text-green-800 border-green-200"
          : "bg-amber-100 text-amber-800 border-amber-200"
      }`}
    >
      {status === "published" ? "Published" : "Draft"}
    </span>
  );
}

export default function AdminWeeklyMenuPage() {
  const [menus, setMenus] = useState<WeeklyMenu[]>([]);
  const [meals, setMeals] = useState<AdminMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [mealSearch, setMealSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [menuList, mealList] = await Promise.all([listAdminWeeklyMenus(), listAdminMeals()]);
      setMenus(
        [...menuList].sort((a, b) =>
          String(b.weekStartDate ?? "").localeCompare(String(a.weekStartDate ?? ""))
        )
      );
      setMeals([...mealList].sort((a, b) => a.name.localeCompare(b.name)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const mealsById = useMemo(() => new Map(meals.map((m) => [m._id, m])), [meals]);
  const visibleMeals = useMemo(() => {
    const q = mealSearch.trim().toLowerCase();
    return meals.filter(
      (m) => !q || [m.name, m.category].some((v) => v?.toLowerCase().includes(q))
    );
  }, [meals, mealSearch]);

  const weekInfo = useMemo(() => {
    if (!form) return null;
    const monday = mondayOf(form.weekStart);
    if (!monday) return null;
    return { monday, sunday: addDays(monday, 6), ...isoWeek(monday) };
  }, [form]);

  const patchForm = (patch: Partial<FormState>) =>
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));

  const setWeekStart = (value: string) => {
    if (!form) return;
    const monday = mondayOf(value);
    if (!monday) { patchForm({ weekStart: value }); return; }
    patchForm({
      weekStart: toDateInputValue(monday), // snap any picked day to its Monday
      cutoffLocal: form.cutoffTouched
        ? form.cutoffLocal
        : toDateTimeLocalValue(defaultCutoff(monday)),
    });
  };

  const toggleMeal = (mealId: string, checked: boolean) => {
    if (!form) return;
    patchForm({
      selectedMealIds: checked
        ? [...form.selectedMealIds, mealId]
        : form.selectedMealIds.filter((id) => id !== mealId),
    });
  };

  const patchSpecial = (mealId: string, patch: Partial<SpecialDraft>) => {
    if (!form) return;
    const meal = mealsById.get(mealId);
    const current: SpecialDraft = form.specials[mealId] ?? {
      enabled: false,
      priceDollars: meal ? (meal.price / 100).toFixed(2) : "",
      badge: DEFAULT_SPECIAL_BADGE,
      description: "",
    };
    patchForm({ specials: { ...form.specials, [mealId]: { ...current, ...patch } } });
  };

  const buildInput = (): { input: Parameters<typeof createWeeklyMenu>[0] } | { error: string } => {
    if (!form) return { error: "Nothing to save." };
    if (!weekInfo) return { error: "Pick a valid week start date." };
    if (form.selectedMealIds.length === 0) return { error: "Select at least one meal for this menu." };
    const specials: WeeklySpecial[] = [];
    for (const mealId of form.selectedMealIds) {
      const draft = form.specials[mealId];
      if (!draft?.enabled) continue;
      const dollars = parseFloat(draft.priceDollars);
      if (Number.isNaN(dollars) || dollars <= 0) {
        return { error: `Enter a special price above $0 for ${mealsById.get(mealId)?.name ?? "the special meal"}.` };
      }
      specials.push({
        mealId,
        meal: null,
        specialPriceCents: Math.round(dollars * 100),
        badge: draft.badge.trim() || DEFAULT_SPECIAL_BADGE,
        description: draft.description.trim() || undefined,
        image: draft.image,
      });
    }
    const cutoff = form.cutoffLocal ? new Date(form.cutoffLocal) : null;
    return {
      input: {
        title: form.title,
        weekStartDate: form.weekStart,
        description: form.description,
        cutoffDate: cutoff && !Number.isNaN(cutoff.getTime()) ? cutoff.toISOString() : undefined,
        availableMealIds: form.selectedMealIds,
        specials,
        status: form.status,
      },
    };
  };

  const save = async () => {
    if (!form) return;
    const built = buildInput();
    if ("error" in built) { setActionError(built.error); return; }
    setSaving(true);
    setActionError(null);
    setNotice(null);
    try {
      const saved = form.id
        ? await updateWeeklyMenu(form.id, built.input)
        : await createWeeklyMenu(built.input);
      setNotice(
        saved.status === "published"
          ? "Menu saved. It is live for customers."
          : "Draft saved. Publish it when you're ready for customers to see it."
      );
      setForm(formFromMenu(saved));
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (menu: WeeklyMenu) => {
    const published = menu.status !== "published";
    setPublishingId(menu._id);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await publishWeeklyMenu(menu._id, published);
      const next: WeeklyMenu = updated ?? { ...menu, status: published ? "published" : "draft" };
      setMenus((prev) => prev.map((m) => (m._id === menu._id ? next : m)));
      if (form?.id === menu._id) patchForm({ status: next.status });
      setNotice(published ? "Menu published — customers can see it now." : "Menu unpublished — back to draft.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setPublishingId(null);
    }
  };

  const remove = async (menu: WeeklyMenu) => {
    setDeletingId(menu._id);
    setActionError(null);
    try {
      await deleteWeeklyMenu(menu._id);
      setMenus((prev) => prev.filter((m) => m._id !== menu._id));
      if (form?.id === menu._id) setForm(null);
      setConfirmDeleteId(null);
      setNotice("Menu deleted.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const menuLabel = (menu: WeeklyMenu) =>
    menu.title || (menu.weekNumber ? `Week ${menu.weekNumber}${menu.year ? `, ${menu.year}` : ""}` : "Weekly menu");

  return (
    <div>
      <AdminPageHeader
        title="Weekly Menu"
        description="Build each week's menu, mark specials, and publish when ready"
      >
        <button
          onClick={() => { setForm(blankForm()); setActionError(null); setNotice(null); }}
          className="min-h-0 inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-medium px-5 py-2.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New menu
        </button>
      </AdminPageHeader>

      {actionError && (
        <p role="alert" className="font-campton text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5">
          {actionError}
        </p>
      )}
      {notice && (
        <p role="status" className="font-campton text-sm text-green-800 bg-green-50 border border-green-200 rounded-xl px-4 py-3 mb-5">
          {notice}
        </p>
      )}

      {/* ── Menu list ─────────────────────────────────────────────────── */}
      <AdminCard className="overflow-hidden mb-6">
        {loading ? (
          <LoadingState label="Loading weekly menus…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : menus.length === 0 ? (
          <EmptyState message="No weekly menus yet. Create the first one with “New menu”." />
        ) : (
          <ul className="divide-y divide-[#F7EDE1]">
            {menus.map((menu) => (
              <li key={menu._id} className="px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="min-w-0 flex-1">
                  <p className="font-campton text-[#222021] font-medium flex flex-wrap items-center gap-2">
                    {menuLabel(menu)}
                    <MenuStatusBadge status={menu.status} />
                    {menu.specials.length > 0 && (
                      <span className="inline-flex items-center gap-1 font-campton text-xs text-[#C24E12]">
                        <Sparkles className="w-3.5 h-3.5" />
                        {menu.specials.length} special{menu.specials.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </p>
                  <p className="font-campton text-xs text-[#868686] mt-1">
                    {menu.weekStartDate ? formatDate(menu.weekStartDate) : "—"}
                    {menu.weekEndDate ? ` – ${formatDate(menu.weekEndDate)}` : ""}
                    {" · "}{menu.availableMealIds.length} meal{menu.availableMealIds.length === 1 ? "" : "s"}
                    {" · Orders close "}{menu.cutoffDate ? formatDateTime(menu.cutoffDate) : "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => { setForm(formFromMenu(menu)); setActionError(null); setNotice(null); }}
                    className="min-h-0 inline-flex items-center gap-1.5 rounded-full border border-[#E8D9C8] bg-white hover:bg-[#FFF1E4] font-campton text-sm px-4 py-2 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => togglePublish(menu)}
                    disabled={publishingId === menu._id}
                    className={`min-h-0 inline-flex items-center gap-1.5 rounded-full font-campton text-sm px-4 py-2 cursor-pointer disabled:opacity-50 ${
                      menu.status === "published"
                        ? "border border-[#E8D9C8] bg-white hover:bg-[#FFF1E4] text-[#222021]"
                        : "bg-green-600 hover:bg-green-700 text-white"
                    }`}
                  >
                    {menu.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {publishingId === menu._id ? "Working…" : menu.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  {confirmDeleteId === menu._id ? (
                    <>
                      <span className="font-campton text-sm text-red-700">Delete this menu?</span>
                      <button
                        onClick={() => remove(menu)}
                        disabled={deletingId === menu._id}
                        className="min-h-0 rounded-full bg-red-600 hover:bg-red-700 text-white font-campton text-sm px-4 py-2 cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === menu._id ? "Deleting…" : "Yes, delete"}
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-0 rounded-full border border-[#E8D9C8] bg-white font-campton text-sm px-4 py-2 cursor-pointer"
                      >
                        Keep it
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(menu._id)}
                      aria-label={`Delete ${menuLabel(menu)}`}
                      className="min-h-0 inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white hover:bg-red-50 text-red-700 font-campton text-sm px-4 py-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      {/* ── Editor ────────────────────────────────────────────────────── */}
      {form && (
        <AdminCard className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-recoleta text-[#222021] text-xl flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#FF7C36]" />
              {form.id ? "Edit menu" : "New menu"}
              <MenuStatusBadge status={form.status} />
            </h2>
            <button
              onClick={() => setForm(null)}
              aria-label="Close editor"
              className="min-h-0 p-2 rounded-lg border border-[#E8D9C8] bg-white text-[#868686] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="font-campton text-sm font-medium text-[#222021]">Title</span>
              <input
                value={form.title}
                onChange={(e) => patchForm({ title: e.target.value })}
                placeholder="e.g. Comfort Classics Week"
                className={`${adminInputClass} w-full mt-1.5`}
              />
            </label>
            <label className="block">
              <span className="font-campton text-sm font-medium text-[#222021]">Week starts (Monday)</span>
              <input
                type="date"
                value={form.weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                aria-label="Week start Monday"
                className={`${adminInputClass} w-full mt-1.5`}
              />
              {weekInfo && (
                <span className="font-campton text-xs text-[#868686] block mt-1.5">
                  {formatDate(weekInfo.monday)} – {formatDate(weekInfo.sunday)} · Week {weekInfo.weekNumber}, {weekInfo.year}
                </span>
              )}
            </label>
            <label className="block">
              <span className="font-campton text-sm font-medium text-[#222021]">Order cutoff</span>
              <input
                type="datetime-local"
                value={form.cutoffLocal}
                onChange={(e) => patchForm({ cutoffLocal: e.target.value, cutoffTouched: true })}
                aria-label="Order cutoff date and time"
                className={`${adminInputClass} w-full mt-1.5`}
              />
              <span className="font-campton text-xs text-[#868686] block mt-1.5">
                Defaults to Thursday 11:59 PM before the week starts.
              </span>
            </label>
            <label className="block">
              <span className="font-campton text-sm font-medium text-[#222021]">Description</span>
              <input
                value={form.description}
                onChange={(e) => patchForm({ description: e.target.value })}
                placeholder="Shown with the menu (optional)"
                className={`${adminInputClass} w-full mt-1.5`}
              />
            </label>
          </div>

          {/* Meal picker */}
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="font-recoleta text-[#222021] text-lg">
                Meals on this menu{" "}
                <span className="font-campton text-sm text-[#868686]">
                  ({form.selectedMealIds.length} selected)
                </span>
              </h3>
              <label className="relative block w-full sm:w-64">
                <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={mealSearch}
                  onChange={(e) => setMealSearch(e.target.value)}
                  placeholder="Search meals…"
                  aria-label="Search meals to add"
                  className={`${adminInputClass} w-full pl-9`}
                />
              </label>
            </div>
            {meals.length === 0 && !loading ? (
              <p className="font-campton text-sm text-[#868686]">No meals found. Add meals first, then build the menu.</p>
            ) : visibleMeals.length === 0 ? (
              <p className="font-campton text-sm text-[#868686]">No meals match that search.</p>
            ) : (
              <ul className="divide-y divide-[#F7EDE1] border border-[#F0E2D4] rounded-2xl overflow-hidden">
                {visibleMeals.map((meal) => {
                  const selected = form.selectedMealIds.includes(meal._id);
                  const special = form.specials[meal._id];
                  return (
                    <li key={meal._id} className={selected ? "bg-[#FFF9F0]" : "bg-white"}>
                      <div className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <label className="flex items-center gap-3 flex-1 min-w-[220px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => toggleMeal(meal._id, e.target.checked)}
                            aria-label={`Include ${meal.name} in this menu`}
                            className="w-5 h-5 shrink-0 accent-[#FF7C36]"
                          />
                          {meal.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={meal.image} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          ) : (
                            <span className="w-10 h-10 rounded-lg bg-[#FFF1E4] shrink-0" aria-hidden />
                          )}
                          <span className="min-w-0">
                            <span className="block font-campton text-sm font-medium text-[#222021] truncate">{meal.name}</span>
                            <span className="block font-campton text-xs text-[#868686]">
                              {meal.category ? `${meal.category} · ` : ""}{formatCents(meal.price)}
                              {!meal.isAvailable && " · unavailable"}
                            </span>
                          </span>
                        </label>
                        {selected && (
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!special?.enabled}
                              onChange={(e) => patchSpecial(meal._id, { enabled: e.target.checked })}
                              aria-label={`Make ${meal.name} a weekly special`}
                              className="w-5 h-5 accent-[#FF7C36]"
                            />
                            <span className="font-campton text-sm text-[#C24E12] font-medium inline-flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" /> Special
                            </span>
                          </label>
                        )}
                      </div>
                      {selected && special?.enabled && (
                        <div className="px-4 pb-4 pl-[4.25rem] grid gap-3 sm:grid-cols-3">
                          <label className="block">
                            <span className="font-campton text-xs font-medium text-[#868686]">Special price</span>
                            <span className="flex items-center gap-1.5 mt-1">
                              <span className="text-[#868686] font-campton text-sm">$</span>
                              <input
                                value={special.priceDollars}
                                onChange={(e) => patchSpecial(meal._id, { priceDollars: e.target.value })}
                                inputMode="decimal"
                                placeholder="9.99"
                                aria-label={`Special price for ${meal.name} in dollars`}
                                className={`${adminInputClass} w-full px-2 py-1.5`}
                              />
                            </span>
                            <span className="font-campton text-xs text-[#868686] block mt-1">
                              Regular {formatCents(meal.price)}
                            </span>
                          </label>
                          <label className="block">
                            <span className="font-campton text-xs font-medium text-[#868686]">Badge text</span>
                            <input
                              value={special.badge}
                              onChange={(e) => patchSpecial(meal._id, { badge: e.target.value })}
                              placeholder={DEFAULT_SPECIAL_BADGE}
                              aria-label={`Badge text for ${meal.name}`}
                              className={`${adminInputClass} w-full mt-1 px-2 py-1.5`}
                            />
                          </label>
                          <label className="block">
                            <span className="font-campton text-xs font-medium text-[#868686]">Special description (optional)</span>
                            <input
                              value={special.description}
                              onChange={(e) => patchSpecial(meal._id, { description: e.target.value })}
                              placeholder="Why this week?"
                              aria-label={`Special description for ${meal.name}`}
                              className={`${adminInputClass} w-full mt-1 px-2 py-1.5`}
                            />
                          </label>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-7">
            <button
              onClick={save}
              disabled={saving}
              className="min-h-0 inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-medium px-6 py-2.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {saving ? "Saving…" : form.status === "published" ? "Save changes" : "Save draft"}
            </button>
            {form.id && (
              <button
                onClick={() => {
                  const menu = menus.find((m) => m._id === form.id);
                  if (menu) togglePublish(menu);
                }}
                disabled={publishingId === form.id}
                className={`min-h-0 inline-flex items-center gap-2 rounded-full font-campton text-sm px-6 py-2.5 cursor-pointer disabled:opacity-50 ${
                  form.status === "published"
                    ? "border border-[#E8D9C8] bg-white hover:bg-[#FFF1E4]"
                    : "bg-green-600 hover:bg-green-700 text-white"
                }`}
              >
                {form.status === "published" ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {form.status === "published" ? "Unpublish" : "Publish"}
              </button>
            )}
            <p className="font-campton text-xs text-[#868686]">
              {form.id
                ? "Publishing applies to the last saved version — save first if you changed meals or specials."
                : "Save the draft first, then publish it from the list."}
            </p>
          </div>
        </AdminCard>
      )}
    </div>
  );
}
