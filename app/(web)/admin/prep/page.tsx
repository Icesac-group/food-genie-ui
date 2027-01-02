"use client";
import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Play, Users } from "lucide-react";
import { toast } from "sonner";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, adminInputClass,
} from "@/components/PageLayout/Admin/admin-ui";
import {
  AdminPrep, addDaysToKey, formatDayLabel, getAdminPrep, mondayOfDate,
  nextSelectableWeekStart, runWeeklyCycle, toDateKey,
} from "@/lib/api/subscriptions";

export default function AdminPrepPage() {
  const [weekStart, setWeekStart] = useState(() => nextSelectableWeekStart());
  const [prep, setPrep] = useState<AdminPrep | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmRun, setConfirmRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async (week: string) => {
    setLoading(true); setError(null);
    try {
      const result = await getAdminPrep(week);
      setPrep(result.prep); setUnavailable(result.unavailable);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load prep counts.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(weekStart); }, [load, weekStart]);

  async function handleRunCycle() {
    setRunning(true); setError(null);
    try {
      const result = await runWeeklyCycle(weekStart);
      setRunResult(result.message);
      toast.success("Weekly cycle complete");
      setConfirmRun(false);
      await load(weekStart);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Weekly cycle failed. Nothing was changed — check and retry.");
      setConfirmRun(false);
    } finally { setRunning(false); }
  }

  return (
    <div>
      <AdminPageHeader
        title="Prep / batching"
        description="Subscription meals to prep, grouped by delivery day and dish"
      >
        <button type="button" onClick={() => setConfirmRun(true)} disabled={running}
          className="inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-50 text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer">
          <Play className="w-4 h-4" /> Run weekly cycle
        </button>
      </AdminPageHeader>

      <AdminCard className="p-4 mb-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" aria-label="Previous week"
            onClick={() => setWeekStart((w) => addDaysToKey(w, -7))}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E8D9C8] hover:border-[#FF7C36] cursor-pointer">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <label className="font-campton text-sm text-[#222021]">
            Week of{" "}
            <input type="date" value={weekStart} aria-label="Week start (Monday)"
              onChange={(e) => {
                if (!e.target.value) return;
                const picked = new Date(`${e.target.value}T00:00:00`);
                if (!Number.isNaN(picked.getTime())) setWeekStart(toDateKey(mondayOfDate(picked)));
              }}
              className={adminInputClass} />
          </label>
          <button type="button" aria-label="Next week"
            onClick={() => setWeekStart((w) => addDaysToKey(w, 7))}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#E8D9C8] hover:border-[#FF7C36] cursor-pointer">
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="font-campton text-sm text-[#868686]">
            {formatDayLabel(weekStart, "monday")} &amp; {formatDayLabel(weekStart, "thursday")} deliveries ·
            cutoff Thursday 11:59pm before
          </span>
          {prep && (
            <span className="ml-auto font-campton text-sm text-[#222021]">
              <strong>{prep.totalMeals}</strong> meals total this week
            </span>
          )}
        </div>
      </AdminCard>

      {runResult && (
        <div role="status" className="mb-5 rounded-2xl border border-green-200 bg-green-50 p-4 font-campton text-sm text-green-900">
          Weekly cycle done — {runResult}
        </div>
      )}
      {unavailable && !loading && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 font-campton text-sm text-amber-900">
          The prep endpoint (<code>GET /subscriptions/admin/prep</code>) isn&apos;t available on the backend yet,
          so there are no batch counts to show. This page will populate as soon as it ships.
        </div>
      )}

      {loading ? (
        <AdminCard><LoadingState label="Loading prep counts…" /></AdminCard>
      ) : error ? (
        <AdminCard><ErrorState message={error} onRetry={() => load(weekStart)} /></AdminCard>
      ) : !prep || prep.totalMeals === 0 ? (
        <AdminCard>
          <EmptyState message={unavailable
            ? "No prep data yet — waiting on the backend prep endpoint."
            : "No subscription meals to prep for this week yet. Selections appear here as customers choose (or auto-repeat) before the cutoff."} />
        </AdminCard>
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          {prep.days.map((day) => {
            const pct = day.capacity ? Math.min(100, (day.totalMeals / day.capacity) * 100) : null;
            const over = day.capacity !== null && day.totalMeals > day.capacity;
            return (
              <AdminCard key={day.day} className="overflow-hidden">
                <div className="px-5 pt-5 pb-3 border-b border-[#F7EDE1]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-recoleta text-[#222021] text-xl">{formatDayLabel(weekStart, day.day)}</h2>
                    <p className="font-campton text-sm text-[#222021]">
                      <strong>{day.totalMeals}</strong> meals
                      {day.capacity !== null && (
                        <span className={over ? "text-red-700 font-semibold" : "text-[#868686]"}>
                          {" "}/ {day.capacity} capacity{over ? " — over capacity!" : ""}
                        </span>
                      )}
                    </p>
                  </div>
                  {pct !== null && (
                    <div className="mt-2 h-2.5 rounded-full bg-[#F7EDE1] overflow-hidden" aria-hidden="true">
                      <div className={`h-full rounded-full ${over ? "bg-red-500" : pct >= 85 ? "bg-amber-500" : "bg-[#FF7C36]"}`}
                        style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  {day.capacity === null && (
                    <p className="font-campton text-xs text-[#868686] mt-1">No capacity limit reported for this day.</p>
                  )}
                </div>
                {day.dishes.length === 0 ? (
                  <p className="font-campton text-[#868686] text-sm px-5 py-8 text-center">Nothing to prep this day.</p>
                ) : (
                  <ul className="divide-y divide-[#F7EDE1]">
                    {day.dishes.map((dish) => {
                      const key = `${day.day}-${dish.mealId}`;
                      const open = expanded === key;
                      return (
                        <li key={key} className="px-5 py-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-campton text-[#222021] text-sm font-medium">{dish.name}</span>
                            <span className="inline-flex items-center gap-3">
                              <span className="font-recoleta text-[#222021] text-lg" aria-label={`${dish.quantity} to prep`}>
                                × {dish.quantity}
                              </span>
                              {dish.allocations.length > 0 && (
                                <button type="button" aria-expanded={open}
                                  onClick={() => setExpanded(open ? null : key)}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#E8D9C8] px-3 py-1 font-campton text-xs hover:border-[#FF7C36] hover:text-[#FF7C36] cursor-pointer">
                                  <Users className="w-3.5 h-3.5" />
                                  {dish.allocations.length} customer{dish.allocations.length === 1 ? "" : "s"}
                                </button>
                              )}
                            </span>
                          </div>
                          {open && (
                            <ul className="mt-2 grid gap-1 rounded-xl bg-[#FFF9F0] border border-[#F0E2D4] p-3">
                              {dish.allocations.map((alloc, i) => (
                                <li key={`${alloc.email ?? alloc.customerName}-${i}`}
                                  className="flex items-center justify-between gap-3 font-campton text-sm">
                                  <span className="text-[#222021] truncate">
                                    {alloc.customerName}
                                    {alloc.email && alloc.email !== alloc.customerName && (
                                      <span className="text-[#868686] text-xs"> · {alloc.email}</span>
                                    )}
                                  </span>
                                  <span className="text-[#868686] shrink-0">× {alloc.quantity}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </AdminCard>
            );
          })}
        </div>
      )}

      {confirmRun && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/40 p-4"
          role="dialog" aria-modal="true" aria-label="Run weekly cycle">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h2 className="font-recoleta text-[#222021] text-xl mb-2">Run the weekly cycle?</h2>
            <p className="font-campton text-[#868686] text-sm mb-6">
              For the week of {formatDayLabel(weekStart, "monday")}: locks selections at the cutoff,
              auto-repeats last week&apos;s meals for anyone who didn&apos;t choose, assigns Monday/Thursday
              batches, and charges saved cards. Skipped and paused subscriptions are left alone.
              This can&apos;t be undone from here.
            </p>
            <div className="flex flex-wrap gap-3 justify-end">
              <button type="button" onClick={() => setConfirmRun(false)} disabled={running}
                className="rounded-full border border-[#E8D9C8] bg-white text-[#222021] font-campton text-sm px-5 py-2.5 cursor-pointer">
                Not yet
              </button>
              <button type="button" onClick={handleRunCycle} disabled={running}
                className="inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-50 text-white font-campton text-sm font-semibold px-6 py-2.5 cursor-pointer">
                <Play className="w-4 h-4" /> {running ? "Running…" : "Run weekly cycle"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
