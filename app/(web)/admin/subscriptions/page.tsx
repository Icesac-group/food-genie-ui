"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  AdminSubscription, customerLabel, errorMessage, formatCents, formatDate,
  listAdminSubscriptions, shortId,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, StatusBadge,
  adminInputClass, adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSubscriptions(await listAdminSubscriptions());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const statuses = useMemo(
    () => Array.from(new Set(subscriptions.map((s) => s.status).filter(Boolean))) as string[],
    [subscriptions]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions
      .filter((s) => !status || s.status === status)
      .filter((s) => !q || [s.customer.name, s.customer.email, s.plan, s._id]
        .some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) =>
        new Date(b.createdAt ?? b.startDate ?? 0).getTime() -
        new Date(a.createdAt ?? a.startDate ?? 0).getTime()
      );
  }, [subscriptions, search, status]);

  return (
    <div>
      <AdminPageHeader title="Subscriptions" description="Customer meal subscriptions" />

      <AdminCard className="p-4 mb-5">
        <div className="flex flex-wrap gap-3">
          <label className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer, email or plan…"
              aria-label="Search subscriptions"
              className={`${adminInputClass} w-full pl-9`}
            />
          </label>
          {statuses.length > 0 && (
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className={adminInputClass}>
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
        </div>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading subscriptions…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState message={search || status ? "No subscriptions match these filters." : "No subscriptions yet."} />
        ) : (
          <>
            <p className="font-campton text-xs text-[#868686] px-5 pt-4">
              {visible.length} subscription{visible.length === 1 ? "" : "s"}
            </p>
            <div className="overflow-x-auto">
              <table className={adminTableClass}>
                <thead>
                  <tr>
                    <th className={adminThClass}>Subscription</th>
                    <th className={adminThClass}>Customer</th>
                    <th className={adminThClass}>Plan</th>
                    <th className={adminThClass}>Status</th>
                    <th className={adminThClass}>Started</th>
                    <th className={adminThClass}>Next</th>
                    <th className={adminThClass}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((sub) => (
                    <tr key={sub._id} className="hover:bg-[#FFF9F0]">
                      <td className={`${adminTdClass} whitespace-nowrap`}>{shortId(sub._id)}</td>
                      <td className={adminTdClass}>
                        {sub.customer._id ? (
                          <Link href={`/admin/customers/${sub.customer._id}`} className="font-medium hover:text-[#FF7C36] hover:underline">
                            {customerLabel(sub.customer)}
                          </Link>
                        ) : (
                          <span className="font-medium">{customerLabel(sub.customer)}</span>
                        )}
                        {sub.customer.email && (
                          <span className="block text-xs text-[#868686]">{sub.customer.email}</span>
                        )}
                      </td>
                      <td className={adminTdClass}>
                        {sub.plan || "—"}
                        {sub.mealsPerWeek ? (
                          <span className="block text-xs text-[#868686]">{sub.mealsPerWeek} meals/week</span>
                        ) : null}
                      </td>
                      <td className={adminTdClass}>
                        {sub.status ? <StatusBadge status={sub.status} /> : "—"}
                      </td>
                      <td className={`${adminTdClass} whitespace-nowrap`}>{formatDate(sub.startDate ?? sub.createdAt)}</td>
                      <td className={`${adminTdClass} whitespace-nowrap`}>{formatDate(sub.nextDate ?? sub.endDate)}</td>
                      <td className={adminTdClass}>{formatCents(sub.amountCents)}</td>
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
