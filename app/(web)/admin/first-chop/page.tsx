"use client";
import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { errorMessage, formatDateTime } from "@/lib/api/admin";
import {
  ReservationList, listReservations, reservationsToCsv,
} from "@/lib/api/first-chop";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState,
  adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

function downloadCsv(list: ReservationList) {
  const blob = new Blob([reservationsToCsv(list.entries)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `foodgenie-first-chop-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminFirstChopPage() {
  const [list, setList] = useState<ReservationList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setList(await listReservations());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const stats = [
    { label: "Reserved packs", value: list ? `${list.reserved} / ${list.capacity}` : "…" },
    { label: "Remaining", value: list ? String(list.remaining) : "…" },
    { label: "Waitlist", value: list ? String(list.waitlisted) : "…" },
    { label: "Total signups", value: list ? String(list.totalCount) : "…" },
  ];

  return (
    <div>
      <AdminPageHeader
        title="First Chop Pack"
        description="Founding pack reservations. No payment taken yet; send the payment link once the kitchen date is locked."
      >
        <button
          onClick={() => list && downloadCsv(list)}
          disabled={loading || !list || list.entries.length === 0}
          className="inline-flex items-center gap-2 rounded-full bg-[#FF7C36] px-5 py-2.5 font-campton text-sm font-semibold text-white hover:bg-[#FF6B1F] disabled:opacity-50"
        >
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </AdminPageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#F0E2D4] bg-white p-5 shadow-sm">
            <p className="mb-2 font-campton text-xs font-semibold uppercase tracking-wide text-[#868686]">{s.label}</p>
            <p className="font-recoleta text-2xl text-[#222021] md:text-3xl">{loading ? "…" : s.value}</p>
          </div>
        ))}
      </div>

      {list && list.bySource.length > 0 && (
        <AdminCard title="Signups by source" className="mb-6 pb-5">
          <div className="flex flex-wrap gap-2 px-5">
            {list.bySource.map((row) => (
              <span key={row.source} className="rounded-full bg-[#FFF1E4] px-4 py-1.5 font-campton text-sm text-[#222021]">
                {row.source}: <strong>{row.count}</strong>
              </span>
            ))}
          </div>
        </AdminCard>
      )}

      <AdminCard className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading reservations…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !list || list.entries.length === 0 ? (
          <EmptyState message="No First Chop reservations yet. Share the reserve page link to start filling the 8 packs." />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${adminTableClass} min-w-[1100px]`}>
              <thead>
                <tr>
                  <th className={adminThClass}>Name</th>
                  <th className={adminThClass}>Email</th>
                  <th className={adminThClass}>Phone</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Dishes</th>
                  <th className={adminThClass}>Suggestions</th>
                  <th className={adminThClass}>Allergies</th>
                  <th className={adminThClass}>Source</th>
                  <th className={adminThClass}>Reserved</th>
                </tr>
              </thead>
              <tbody>
                {list.entries.map((entry) => (
                  <tr key={entry.id || entry.email} className="hover:bg-[#FFF9F0]">
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.name}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.email}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.phone}</td>
                    <td className={adminTdClass}>
                      <span className={`rounded-full px-3 py-1 font-campton text-xs font-semibold ${
                        entry.status === "reserved" ? "bg-[#FF7C36] text-white" : "bg-[#FFF1E4] text-[#B34700]"
                      }`}>
                        {entry.status}
                      </span>
                    </td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{(entry.dishInterests ?? []).join(", ") || "—"}</td>
                    <td className={adminTdClass}>{entry.suggestions || "—"}</td>
                    <td className={adminTdClass}>{entry.allergies || "—"}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>
                      {[entry.utmSource, entry.utmMedium, entry.utmCampaign].filter(Boolean).join(" / ") || entry.source || "—"}
                    </td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
