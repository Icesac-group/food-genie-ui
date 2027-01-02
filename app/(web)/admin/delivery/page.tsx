"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Phone, Printer } from "lucide-react";
import {
  AdminOrder, DeliveryRunGroup, OrderStatus, customerLabel, errorMessage, formatCents,
  formatDate, getDeliveryRun, nextStatuses, parseAddress, statusLabel,
  updateOrderStatus,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, PaymentBadge,
  StatusBadge, adminInputClass,
} from "@/components/PageLayout/Admin/admin-ui";
import { OrderLabel, OrderQr } from "@/components/PageLayout/Admin/OrderQr";

function todayLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function AdminDeliveryPage() {
  const [date, setDate] = useState(todayLocal());
  const [groups, setGroups] = useState<DeliveryRunGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [view, setView] = useState<"run" | "labels">("run");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setGroups(await getDeliveryRun(date));
    } catch (err) {
      setError(errorMessage(err));
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const quickAction = async (order: AdminOrder, status: OrderStatus) => {
    setUpdatingId(order._id);
    setActionError(null);
    try {
      const updated = await updateOrderStatus(order._id, status);
      setGroups((prev) =>
        prev.map((group) => ({
          ...group,
          stops: group.stops.map((stop) =>
            stop._id === order._id ? updated ?? { ...stop, status } : stop
          ),
        }))
      );
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const totalStops = groups.reduce((sum, g) => sum + g.stops.length, 0);

  return (
    <div>
      {/* Print: only the run sheet, no site chrome / admin nav / controls. */}
      <style>{`
        @media print {
          header, footer, aside, .no-print { display: none !important; }
          body { background: #fff !important; }
          #run-sheet { box-shadow: none !important; }
          #run-sheet section { break-inside: avoid; border: 1px solid #ddd !important; }
        }
      `}</style>

      <div className="no-print">
        <AdminPageHeader
          title="Delivery"
          description="Today's run for our own drivers — grouped by area / driver"
        >
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 font-campton text-sm text-[#868686]">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || todayLocal())}
                aria-label="Delivery date"
                className={adminInputClass}
              />
            </label>
            <div className="flex rounded-full border border-[#E8D9C8] bg-white p-1" role="tablist" aria-label="Delivery view">
              {(["run", "labels"] as const).map((v) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`min-h-0 rounded-full font-campton text-sm font-semibold px-4 py-1.5 cursor-pointer capitalize ${
                    view === v ? "bg-[#FF7C36] text-white" : "text-[#222021] hover:bg-[#FFF1E4]"
                  }`}
                >
                  {v === "run" ? "Run sheet" : "Labels"}
                </button>
              ))}
            </div>
            <button
              onClick={() => window.print()}
              disabled={loading || totalStops === 0}
              className="min-h-0 inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" /> {view === "run" ? "Print run sheet" : "Print labels"}
            </button>
          </div>
        </AdminPageHeader>

        {actionError && (
          <p role="alert" className="font-campton text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5">
            {actionError}
          </p>
        )}
      </div>

      {loading ? (
        <AdminCard><LoadingState label="Loading delivery run…" /></AdminCard>
      ) : error ? (
        <AdminCard><ErrorState message={error} onRetry={load} /></AdminCard>
      ) : totalStops === 0 ? (
        <AdminCard>
          <EmptyState message={`No deliveries scheduled for ${formatDate(date)}.`} />
        </AdminCard>
      ) : (
        <div id="run-sheet" className="space-y-6">
          <div className="hidden print:block">
            <h1 className="font-recoleta text-2xl text-[#222021]">FoodGenie delivery run sheet</h1>
            <p className="font-campton text-sm text-[#868686]">
              {formatDate(date)} · {totalStops} stop{totalStops === 1 ? "" : "s"}
            </p>
          </div>
          {view === "labels" ? (
            <div className="flex flex-wrap gap-4">
              {groups.flatMap((group) => group.stops).map((stop) => (
                <OrderLabel key={stop._id} order={stop} />
              ))}
            </div>
          ) : groups.map((group) => (
            <AdminCard
              key={group.key}
              title={`${group.label} · ${group.stops.length} stop${group.stops.length === 1 ? "" : "s"}`}
              className="overflow-hidden"
            >
              <ol className="divide-y divide-[#F7EDE1]">
                {group.stops.map((stop, index) => {
                  const address = parseAddress(stop.deliveryAddress);
                  const actions = nextStatuses(stop.status).filter((s) => s !== "canceled");
                  return (
                    <li key={stop._id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-campton text-sm text-[#222021]">
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FF7C36] text-white text-xs font-bold mr-2 align-middle">
                              {index + 1}
                            </span>
                            <span className="font-semibold text-base">{customerLabel(stop.customer)}</span>{" "}
                            <Link
                              href={`/admin/orders/${stop._id}`}
                              className="text-[#FF7C36] font-semibold hover:underline no-print"
                            >
                              #{stop.shortCode}
                            </Link>
                            <span className="hidden print:inline text-[#868686]">#{stop.shortCode}</span>
                          </p>
                          {stop.customer.phone && (
                            <p className="font-campton mt-1.5">
                              <a
                                href={`tel:${stop.customer.phone}`}
                                className="inline-flex items-center gap-1.5 text-base font-semibold text-[#222021] hover:text-[#FF7C36]"
                              >
                                <Phone className="w-4 h-4 text-[#FF7C36]" />
                                {stop.customer.phone}
                              </a>
                            </p>
                          )}
                          {address.lines.length > 0 && (
                            <p className="flex items-start gap-1.5 font-campton text-sm font-medium text-[#222021] mt-1">
                              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#FF7C36]" />
                              <span>
                                {address.lines.map((line, i) => (
                                  <span key={i} className="block">{line}</span>
                                ))}
                              </span>
                            </p>
                          )}
                          <p className="font-campton text-sm text-[#868686] mt-1.5">
                            {stop.items.length > 0
                              ? stop.items.map((i) => `${i.quantity}× ${i.mealName}`).join(", ")
                              : "No items listed"}
                          </p>
                          {stop.driver?.name && (
                            <p className="font-campton text-xs text-[#868686] mt-1">
                              Driver: {stop.driver.name}
                              {stop.driver.phone ? ` · ${stop.driver.phone}` : ""}
                            </p>
                          )}
                          {stop.notes && (
                            <p className="font-campton text-xs text-[#868686] mt-1">Notes: {stop.notes}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <OrderQr code={stop.shortCode} size={72} />
                          <span className="font-mono font-bold text-sm tracking-wider text-[#222021]">
                            {stop.shortCode}
                          </span>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <div className="flex items-center gap-2">
                            <PaymentBadge status={stop.paymentStatus} />
                            <StatusBadge status={stop.status} />
                          </div>
                          <p className="font-campton text-sm font-semibold text-[#222021]">
                            {formatCents(stop.totalAmount)}
                          </p>
                          {actions.length > 0 && (
                            <div className="flex flex-wrap justify-end gap-1.5 no-print">
                              {actions.map((status) => (
                                <button
                                  key={status}
                                  onClick={() => quickAction(stop, status)}
                                  disabled={updatingId === stop._id}
                                  className="min-h-0 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-xs font-semibold px-3.5 py-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  {updatingId === stop._id ? "Updating…" : statusLabel(status)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </AdminCard>
          ))}
        </div>
      )}
    </div>
  );
}
