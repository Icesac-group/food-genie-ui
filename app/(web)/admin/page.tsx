"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock, DollarSign, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import {
  AdminOrder, AdminStats, customerLabel, deriveStats, errorMessage, formatCents,
  formatDate, getAdminStats, listAdminOrders, orderItemsCount, ORDER_STATUSES,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, PaymentBadge,
  StatusBadge, adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recent, setRecent] = useState<AdminOrder[]>([]);
  const [statsDerived, setStatsDerived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [statsResult, ordersResult] = await Promise.allSettled([
      getAdminStats(),
      listAdminOrders(),
    ]);
    const orders = ordersResult.status === "fulfilled" ? ordersResult.value : [];
    const sorted = [...orders].sort(
      (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
    );
    setRecent(sorted.slice(0, 8));

    if (statsResult.status === "fulfilled") {
      setStats(statsResult.value);
      setStatsDerived(false);
    } else if (ordersResult.status === "fulfilled") {
      // Stats endpoint missing/unavailable: derive from the orders list.
      setStats(deriveStats(orders));
      setStatsDerived(true);
    } else {
      setStats(null);
      setError(errorMessage(ordersResult.reason));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const cards = stats
    ? [
        { label: "Orders today", value: String(stats.ordersToday), icon: CalendarDays },
        { label: "Orders this week", value: String(stats.ordersThisWeek), icon: ShoppingBag },
        { label: "Pending orders", value: String(stats.pendingOrders), icon: Clock },
        { label: "Revenue today", value: formatCents(stats.revenueTodayCents), icon: DollarSign },
        { label: "Revenue this week", value: formatCents(stats.revenueThisWeekCents), icon: TrendingUp },
        { label: "Revenue total", value: formatCents(stats.revenueTotalCents), icon: Wallet },
      ]
    : [];

  const byStatus = stats?.byStatus ?? {};
  const maxByStatus = Math.max(1, ...Object.values(byStatus).map((n) => Number(n) || 0));

  return (
    <div>
      <AdminPageHeader
        title="Overview"
        description={stats ? `${stats.totalOrders} orders all time` : "How FoodGenie is doing"}
      >
        <Link
          href="/admin/insights"
          className="rounded-full border border-[#FFD4B3] bg-white px-4 py-2 font-campton text-sm font-medium text-[#C24E12] transition-colors hover:bg-[#FFF1E4]"
        >
          Meal insights →
        </Link>
      </AdminPageHeader>

      {loading ? (
        <AdminCard><LoadingState label="Loading overview…" /></AdminCard>
      ) : error ? (
        <AdminCard><ErrorState message={error} onRetry={load} /></AdminCard>
      ) : stats ? (
        <>
          {statsDerived && (
            <p className="font-campton text-xs text-[#B07A4F] bg-[#FFF1E4] border border-[#FFD4B3] rounded-xl px-4 py-2.5 mb-4">
              Stats endpoint unavailable — figures below are derived from the orders list.
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            {cards.map(({ label, value, icon: Icon }) => (
              <div key={label} className="bg-white border border-[#F0E2D4] rounded-2xl shadow-sm p-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-campton text-xs font-semibold uppercase tracking-wide text-[#868686]">{label}</p>
                  <span className="w-8 h-8 rounded-lg bg-[#FFF1E4] flex items-center justify-center">
                    <Icon className="w-4 h-4 text-[#FF7C36]" />
                  </span>
                </div>
                <p className="font-recoleta text-[#222021] text-2xl md:text-3xl">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <AdminCard title="Orders by status" className="lg:col-span-1 pb-5">
              <div className="px-5 space-y-3">
                {ORDER_STATUSES.map((status) => {
                  const count = Number(byStatus[status] ?? 0) || 0;
                  return (
                    <div key={status}>
                      <div className="flex items-center justify-between mb-1">
                        <StatusBadge status={status} />
                        <span className="font-campton text-sm text-[#222021] font-medium">{count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#F7EDE1] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FF7C36]"
                          style={{ width: `${(count / maxByStatus) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </AdminCard>

            <AdminCard title="Recent orders" className="lg:col-span-2 overflow-hidden">
              {recent.length === 0 ? (
                <EmptyState message="No orders yet. New orders will show up here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className={adminTableClass}>
                    <thead>
                      <tr>
                        <th className={adminThClass}>Order</th>
                        <th className={adminThClass}>Customer</th>
                        <th className={adminThClass}>Items</th>
                        <th className={adminThClass}>Total</th>
                        <th className={adminThClass}>Payment</th>
                        <th className={adminThClass}>Status</th>
                        <th className={adminThClass}>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((order) => (
                        <tr key={order._id} className="hover:bg-[#FFF9F0]">
                          <td className={adminTdClass}>
                            <Link href={`/admin/orders/${order._id}`} className="text-[#FF7C36] font-semibold hover:underline">
                              #{order.shortCode}
                            </Link>
                          </td>
                          <td className={adminTdClass}>{customerLabel(order.customer)}</td>
                          <td className={adminTdClass}>{orderItemsCount(order)}</td>
                          <td className={adminTdClass}>{formatCents(order.totalAmount)}</td>
                          <td className={adminTdClass}><PaymentBadge status={order.paymentStatus} /></td>
                          <td className={adminTdClass}><StatusBadge status={order.status} /></td>
                          <td className={`${adminTdClass} whitespace-nowrap`}>{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="px-5 py-4">
                <Link href="/admin/orders" className="font-campton text-sm text-[#FF7C36] font-semibold hover:underline">
                  View all orders →
                </Link>
              </div>
            </AdminCard>
          </div>
        </>
      ) : null}
    </div>
  );
}
