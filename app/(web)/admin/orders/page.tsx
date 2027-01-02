"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import {
  AdminOrder, ORDER_STATUSES, PAYMENT_STATUSES, customerLabel, errorMessage,
  formatCents, formatDate, listAdminOrders, orderItemsCount, statusLabel,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, PaymentBadge,
  StatusBadge, adminInputClass, adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAdminOrders({
        status: status || undefined,
        paymentStatus: paymentStatus || undefined,
        search: debouncedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setOrders(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, paymentStatus, debouncedSearch, from, to]);

  useEffect(() => { load(); }, [load]);

  // Client-side pass as well, so filtering still works if the backend
  // ignores some query params.
  const visible = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return orders
      .filter((o) => !status || o.status === status)
      .filter((o) => !paymentStatus || (o.paymentStatus ?? "") === paymentStatus)
      .filter((o) => {
        if (!from && !to) return true;
        if (!o.createdAt) return false;
        const created = new Date(o.createdAt).getTime();
        if (from && created < new Date(`${from}T00:00:00`).getTime()) return false;
        if (to && created > new Date(`${to}T23:59:59.999`).getTime()) return false;
        return true;
      })
      .filter((o) => {
        if (!q) return true;
        return [o._id, o.customer.name, o.customer.email, o.customer.phone]
          .some((v) => v?.toLowerCase().includes(q));
      })
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [orders, status, paymentStatus, from, to, debouncedSearch]);

  const hasFilters = !!(search || status || paymentStatus || from || to);
  const clearFilters = () => {
    setSearch(""); setStatus(""); setPaymentStatus(""); setFrom(""); setTo("");
  };

  return (
    <div>
      <AdminPageHeader title="Orders" description="Search, filter and manage customer orders" />

      <AdminCard className="p-4 mb-5">
        <div className="flex flex-wrap gap-3">
          <label className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer, email, phone or order id…"
              aria-label="Search orders"
              className={`${adminInputClass} w-full pl-9`}
            />
          </label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className={adminInputClass}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} aria-label="Filter by payment status" className={adminInputClass}>
            <option value="">All payments</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 font-campton text-sm text-[#868686]">
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className={adminInputClass} />
          </label>
          <label className="flex items-center gap-2 font-campton text-sm text-[#868686]">
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className={adminInputClass} />
          </label>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="min-h-0 inline-flex items-center gap-1 font-campton text-sm text-[#FF7C36] font-semibold px-2 py-2 cursor-pointer hover:underline"
            >
              <X className="w-4 h-4" /> Clear
            </button>
          )}
        </div>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading orders…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState message={hasFilters ? "No orders match these filters." : "No orders yet."} />
        ) : (
          <>
            <p className="font-campton text-xs text-[#868686] px-5 pt-4">
              {visible.length} order{visible.length === 1 ? "" : "s"}
            </p>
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
                  {visible.map((order) => (
                    <tr
                      key={order._id}
                      onClick={() => router.push(`/admin/orders/${order._id}`)}
                      className="hover:bg-[#FFF9F0] cursor-pointer"
                    >
                      <td className={adminTdClass}>
                        <Link
                          href={`/admin/orders/${order._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#FF7C36] font-semibold hover:underline"
                        >
                          #{order.shortCode}
                        </Link>
                      </td>
                      <td className={adminTdClass}>
                        <span className="block font-medium">{customerLabel(order.customer)}</span>
                        {order.customer.email && (
                          <span className="block text-xs text-[#868686]">{order.customer.email}</span>
                        )}
                      </td>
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
          </>
        )}
      </AdminCard>
    </div>
  );
}
