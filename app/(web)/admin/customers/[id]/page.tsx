"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CreditCard, Mail, Phone } from "lucide-react";
import {
  AdminUserDetail, errorMessage, formatCents, formatDate, getAdminUserDetail,
  orderItemsCount,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, PaymentBadge,
  StatusBadge, adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await getAdminUserDetail(id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <AdminCard><LoadingState label="Loading customer…" /></AdminCard>;
  if (error || !detail) {
    return (
      <div>
        <BackLink />
        <AdminCard><ErrorState message={error ?? "Customer not found."} onRetry={load} /></AdminCard>
      </div>
    );
  }

  const { user, orders, subscriptions, savedCards } = detail;
  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
  );

  return (
    <div>
      <BackLink />
      <AdminPageHeader
        accent="Customer"
        title={user.name || user.email || "Customer"}
        description={`Joined ${formatDate(user.createdAt)}${user.role ? ` · ${user.role}` : ""}`}
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <AdminCard title="Orders" className="overflow-hidden">
            {sortedOrders.length === 0 ? (
              <EmptyState message="This customer hasn't ordered yet." />
            ) : (
              <div className="overflow-x-auto">
                <table className={adminTableClass}>
                  <thead>
                    <tr>
                      <th className={adminThClass}>Order</th>
                      <th className={adminThClass}>Items</th>
                      <th className={adminThClass}>Total</th>
                      <th className={adminThClass}>Payment</th>
                      <th className={adminThClass}>Status</th>
                      <th className={adminThClass}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedOrders.map((order) => (
                      <tr key={order._id} className="hover:bg-[#FFF9F0]">
                        <td className={adminTdClass}>
                          <Link href={`/admin/orders/${order._id}`} className="text-[#FF7C36] font-semibold hover:underline">
                            #{order.shortCode}
                          </Link>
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
            )}
          </AdminCard>

          <AdminCard title="Subscriptions" className="pb-5">
            {subscriptions.length === 0 ? (
              <p className="font-campton text-sm text-[#868686] px-5">No subscriptions.</p>
            ) : (
              <ul className="px-5 space-y-3">
                {subscriptions.map((sub) => (
                  <li key={sub._id} className="flex flex-wrap items-center justify-between gap-2 border border-[#F0E2D4] rounded-xl px-4 py-3">
                    <div className="font-campton text-sm">
                      <p className="font-medium text-[#222021]">
                        {sub.plan || "Subscription"}
                        {sub.mealsPerWeek ? ` · ${sub.mealsPerWeek} meals/week` : ""}
                      </p>
                      <p className="text-xs text-[#868686]">
                        Started {formatDate(sub.startDate ?? sub.createdAt)}
                        {sub.nextDate ? ` · Next ${formatDate(sub.nextDate)}` : ""}
                      </p>
                    </div>
                    {sub.status && <StatusBadge status={sub.status} />}
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>

        <div className="space-y-6">
          <AdminCard title="Contact" className="pb-5">
            <div className="px-5 font-campton text-sm space-y-2">
              {user.email && (
                <p className="flex items-center gap-2 text-[#868686]">
                  <Mail className="w-4 h-4 shrink-0" />
                  <a href={`mailto:${user.email}`} className="hover:text-[#FF7C36] break-all">{user.email}</a>
                </p>
              )}
              {user.phone && (
                <p className="flex items-center gap-2 text-[#868686]">
                  <Phone className="w-4 h-4 shrink-0" />
                  <a href={`tel:${user.phone}`} className="hover:text-[#FF7C36]">{user.phone}</a>
                </p>
              )}
              <p className="text-[#868686]">
                Status:{" "}
                <span className="text-[#222021]">
                  {user.isActive === undefined ? "—" : user.isActive ? "Active" : "Inactive"}
                </span>
              </p>
            </div>
          </AdminCard>

          <AdminCard title="Saved cards" className="pb-5">
            {savedCards.length === 0 ? (
              <p className="font-campton text-sm text-[#868686] px-5">No saved cards.</p>
            ) : (
              <ul className="px-5 space-y-3">
                {savedCards.map((card, i) => (
                  <li key={i} className="flex items-center gap-3 border border-[#F0E2D4] rounded-xl px-4 py-3">
                    <CreditCard className="w-5 h-5 text-[#FF7C36] shrink-0" />
                    <div className="font-campton text-sm">
                      <p className="font-medium text-[#222021] capitalize">
                        {card.brand || "Card"} ···· {card.last4 || "????"}
                      </p>
                      {(card.expiryMonth || card.expiryYear) && (
                        <p className="text-xs text-[#868686]">
                          Expires {String(card.expiryMonth ?? "").padStart(2, "0")}/{card.expiryYear ?? ""}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/customers"
      className="inline-flex items-center gap-1.5 font-campton text-sm text-[#FF7C36] font-semibold hover:underline mb-4"
    >
      <ArrowLeft className="w-4 h-4" /> Back to customers
    </Link>
  );
}
