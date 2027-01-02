"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Pencil, Search, ToggleLeft, ToggleRight, X } from "lucide-react";
import {
  AdminMeal, errorMessage, formatCents, listAdminMeals, toggleMealAvailability,
  updateMealPrice,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, adminInputClass,
  adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminMealsPage() {
  const [meals, setMeals] = useState<AdminMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMeals(await listAdminMeals());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meals
      .filter((m) => !q || [m.name, m.category].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [meals, search]);

  const startEdit = (meal: AdminMeal) => {
    setEditingId(meal._id);
    setDraftPrice((meal.price / 100).toFixed(2));
    setActionError(null);
  };

  const savePrice = async (meal: AdminMeal) => {
    const dollars = parseFloat(draftPrice);
    if (Number.isNaN(dollars) || dollars < 0) {
      setActionError(`Enter a valid price for ${meal.name} (e.g. 14.99).`);
      return;
    }
    const priceCents = Math.round(dollars * 100);
    setSavingId(meal._id);
    setActionError(null);
    try {
      await updateMealPrice(meal._id, priceCents);
      setMeals((prev) => prev.map((m) => (m._id === meal._id ? { ...m, price: priceCents } : m)));
      setEditingId(null);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const toggle = async (meal: AdminMeal) => {
    const next = !meal.isAvailable;
    setTogglingId(meal._id);
    setActionError(null);
    setMeals((prev) => prev.map((m) => (m._id === meal._id ? { ...m, isAvailable: next } : m)));
    try {
      const confirmed = await toggleMealAvailability(meal._id);
      if (confirmed !== null && confirmed !== next) {
        setMeals((prev) => prev.map((m) => (m._id === meal._id ? { ...m, isAvailable: confirmed } : m)));
      }
    } catch (err) {
      setMeals((prev) => prev.map((m) => (m._id === meal._id ? { ...m, isAvailable: meal.isAvailable } : m)));
      setActionError(errorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <AdminPageHeader title="Meals" description="Toggle availability and edit prices" />

      {actionError && (
        <p role="alert" className="font-campton text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5">
          {actionError}
        </p>
      )}

      <AdminCard className="p-4 mb-5">
        <label className="relative block max-w-md">
          <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search meals…"
            aria-label="Search meals"
            className={`${adminInputClass} w-full pl-9`}
          />
        </label>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading meals…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState message={search ? "No meals match that search." : "No meals yet."} />
        ) : (
          <>
            <p className="font-campton text-xs text-[#868686] px-5 pt-4">
              {visible.length} meal{visible.length === 1 ? "" : "s"} ·{" "}
              {visible.filter((m) => m.isAvailable).length} available
            </p>
            <div className="overflow-x-auto">
              <table className={adminTableClass}>
                <thead>
                  <tr>
                    <th className={adminThClass}>Meal</th>
                    <th className={adminThClass}>Category</th>
                    <th className={adminThClass}>Price</th>
                    <th className={adminThClass}>Available</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((meal) => (
                    <tr key={meal._id} className="hover:bg-[#FFF9F0]">
                      <td className={adminTdClass}>
                        <span className="flex items-center gap-3">
                          {meal.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={meal.image} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          ) : (
                            <span className="w-10 h-10 rounded-lg bg-[#FFF1E4] shrink-0" aria-hidden />
                          )}
                          <span>
                            <span className="block font-medium">{meal.name}</span>
                            {meal.description && (
                              <span className="block text-xs text-[#868686] max-w-xs truncate">{meal.description}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className={adminTdClass}>{meal.category || "—"}</td>
                      <td className={adminTdClass}>
                        {editingId === meal._id ? (
                          <span className="flex items-center gap-1.5">
                            <span className="text-[#868686]">$</span>
                            <input
                              value={draftPrice}
                              onChange={(e) => setDraftPrice(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") savePrice(meal);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              inputMode="decimal"
                              aria-label={`Price for ${meal.name} in dollars`}
                              autoFocus
                              className={`${adminInputClass} w-24 px-2 py-1.5`}
                            />
                            <button
                              onClick={() => savePrice(meal)}
                              disabled={savingId === meal._id}
                              aria-label="Save price"
                              className="min-h-0 p-1.5 rounded-lg bg-[#FF7C36] hover:bg-[#FF6B1F] text-white cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel price edit"
                              className="min-h-0 p-1.5 rounded-lg border border-[#E8D9C8] bg-white text-[#868686] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span className="font-medium">{formatCents(meal.price)}</span>
                            <button
                              onClick={() => startEdit(meal)}
                              aria-label={`Edit price for ${meal.name}`}
                              className="min-h-0 p-1 rounded-md text-[#B8AFA6] hover:text-[#FF7C36] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                      <td className={adminTdClass}>
                        <button
                          onClick={() => toggle(meal)}
                          disabled={togglingId === meal._id}
                          aria-label={`${meal.isAvailable ? "Make unavailable" : "Make available"}: ${meal.name}`}
                          aria-pressed={meal.isAvailable}
                          className="min-h-0 p-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {meal.isAvailable ? (
                            <ToggleRight className="w-8 h-8 text-green-500" />
                          ) : (
                            <ToggleLeft className="w-8 h-8 text-[#CCCCCC]" />
                          )}
                          <span className={`text-xs font-medium ${meal.isAvailable ? "text-green-700" : "text-[#868686]"}`}>
                            {meal.isAvailable ? "Available" : "Unavailable"}
                          </span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminCard>
    </div>
  );
}
