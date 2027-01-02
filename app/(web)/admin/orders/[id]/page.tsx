"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone, Printer, Store, Truck } from "lucide-react";
import {
  AdminOrder, OrderStatus, customerLabel, errorMessage, formatCents, formatDateTime,
  assignDriver, getAdminOrder, nextStatuses, parseAddress, statusLabel, updateOrderStatus,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, ErrorState, LoadingState, PaymentBadge, StatusBadge,
  adminInputClass,
} from "@/components/PageLayout/Admin/admin-ui";
import { OrderLabel } from "@/components/PageLayout/Admin/OrderQr";

export default function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<OrderStatus | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetched = await getAdminOrder(id);
      setOrder(fetched);
      setDriverName(fetched.driver?.name ?? "");
      setDriverPhone(fetched.driver?.phone ?? "");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const applyStatus = async (status: OrderStatus) => {
    setUpdating(status);
    setActionError(null);
    try {
      const updated = await updateOrderStatus(id, status);
      if (updated) setOrder(updated);
      else await load();
      setConfirmingCancel(false);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setUpdating(null);
    }
  };

  const saveDriver = async () => {
    if (!driverName.trim() || !driverPhone.trim()) {
      setActionError("Enter the driver's name and phone number.");
      return;
    }
    setAssigning(true);
    setActionError(null);
    try {
      const updated = await assignDriver(id, { name: driverName.trim(), phone: driverPhone.trim() });
      if (updated) setOrder(updated);
      else await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const printLabel = () => {
    document.body.classList.add("printing-label");
    const cleanup = () => document.body.classList.remove("printing-label");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1000);
  };

  if (loading) return <AdminCard><LoadingState label="Loading order…" /></AdminCard>;
  if (error || !order) {
    return (
      <div>
        <BackLink />
        <AdminCard><ErrorState message={error ?? "Order not found."} onRetry={load} /></AdminCard>
      </div>
    );
  }

  const address = parseAddress(order.deliveryAddress);
  const isPickup = (order.fulfillmentMethod ?? "").toLowerCase() === "pickup";
  const next = nextStatuses(order.status);
  const itemsSubtotal = order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const subtotal = order.subtotalAmount ?? itemsSubtotal;

  return (
    <div>
      <BackLink />
      <AdminPageHeader
        accent="Order"
        title={`#${order.shortCode}`}
        description={`Placed ${formatDateTime(order.createdAt)}`}
      >
        <div className="flex items-center gap-2">
          <PaymentBadge status={order.paymentStatus} />
          <StatusBadge status={order.status} />
        </div>
      </AdminPageHeader>

      {actionError && (
        <p role="alert" className="font-campton text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5">
          {actionError}
        </p>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <AdminCard title="Meals" className="overflow-hidden">
            {order.items.length === 0 ? (
              <p className="font-campton text-sm text-[#868686] px-5 pb-5">No items on this order.</p>
            ) : (
              <ul className="px-5 pb-2">
                {order.items.map((item, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-3 border-b border-[#F7EDE1] last:border-0">
                    <div>
                      <p className="font-campton text-sm font-medium text-[#222021]">{item.mealName}</p>
                      <p className="font-campton text-xs text-[#868686]">
                        {item.quantity} × {formatCents(item.price)}
                      </p>
                    </div>
                    <p className="font-campton text-sm text-[#222021]">{formatCents(item.price * item.quantity)}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="px-5 py-4 bg-[#FFF9F0] border-t border-[#F0E2D4] space-y-1.5 font-campton text-sm">
              <Row label="Subtotal" value={formatCents(subtotal)} />
              <Row label="Delivery fee" value={formatCents(order.deliveryFee ?? 0)} />
              <div className="flex justify-between pt-1.5 border-t border-[#F0E2D4] font-semibold text-[#222021]">
                <span>Total</span>
                <span>{formatCents(order.totalAmount)}</span>
              </div>
            </div>
          </AdminCard>

          <AdminCard title="Status history" className="pb-5">
            {order.statusHistory.length === 0 ? (
              <p className="font-campton text-sm text-[#868686] px-5">
                No history recorded yet — current status is {statusLabel(order.status)}.
              </p>
            ) : (
              <ol className="px-5 relative border-l-2 border-[#FFE8D9] ml-7 space-y-5">
                {order.statusHistory.map((entry, i) => (
                  <li key={i} className="relative pl-5">
                    <span className="absolute -left-[27px] top-1 w-3 h-3 rounded-full bg-[#FF7C36] border-2 border-white shadow" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={entry.status} />
                      <span className="font-campton text-xs text-[#868686]">{formatDateTime(entry.at)}</span>
                    </div>
                    {(entry.by || entry.note) && (
                      <p className="font-campton text-xs text-[#868686] mt-1">
                        {[entry.by, entry.note].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </AdminCard>
        </div>

        <div className="space-y-6">
          <AdminCard title="Update status" className="pb-5">
            <div className="px-5">
              {next.length === 0 ? (
                <p className="font-campton text-sm text-[#868686]">
                  This order is {statusLabel(order.status).toLowerCase()} — no further status changes.
                </p>
              ) : confirmingCancel ? (
                <div>
                  <p className="font-campton text-sm text-[#222021] mb-3">
                    Cancel this order? This can&apos;t be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => applyStatus("canceled")}
                      disabled={updating !== null}
                      className="min-h-0 rounded-full bg-red-600 hover:bg-red-700 text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer disabled:opacity-50"
                    >
                      {updating === "canceled" ? "Canceling…" : "Yes, cancel order"}
                    </button>
                    <button
                      onClick={() => setConfirmingCancel(false)}
                      disabled={updating !== null}
                      className="min-h-0 rounded-full border border-[#E8D9C8] bg-white text-[#222021] font-campton text-sm px-5 py-2.5 cursor-pointer"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {next.map((status) =>
                    status === "canceled" ? (
                      <button
                        key={status}
                        onClick={() => setConfirmingCancel(true)}
                        disabled={updating !== null}
                        className="min-h-0 rounded-full border border-red-200 bg-white text-red-600 hover:bg-red-50 font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer disabled:opacity-50"
                      >
                        Cancel order
                      </button>
                    ) : status === "dispatched" ? (
                      <Link
                        key={status}
                        href={`/admin/dispatch?code=${order.shortCode}`}
                        className="min-h-0 text-center rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-semibold px-5 py-2.5"
                      >
                        Dispatch with driver details
                      </Link>
                    ) : (
                      <button
                        key={status}
                        onClick={() => applyStatus(status)}
                        disabled={updating !== null}
                        className="min-h-0 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer disabled:opacity-50"
                      >
                        {updating === status ? "Updating…" : `Mark as ${statusLabel(status).toLowerCase()}`}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </AdminCard>

          <AdminCard title="Customer" className="pb-5">
            <div className="px-5 font-campton text-sm space-y-2">
              <p className="font-medium text-[#222021]">
                {order.customer._id ? (
                  <Link href={`/admin/customers/${order.customer._id}`} className="hover:text-[#FF7C36] hover:underline">
                    {customerLabel(order.customer)}
                  </Link>
                ) : (
                  customerLabel(order.customer)
                )}
              </p>
              {order.customer.email && (
                <p className="flex items-center gap-2 text-[#868686]">
                  <Mail className="w-4 h-4 shrink-0" />
                  <a href={`mailto:${order.customer.email}`} className="hover:text-[#FF7C36] break-all">{order.customer.email}</a>
                </p>
              )}
              {order.customer.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="w-5 h-5 shrink-0 text-[#FF7C36]" />
                  <a href={`tel:${order.customer.phone}`} className="text-base font-semibold text-[#222021] hover:text-[#FF7C36]">{order.customer.phone}</a>
                </p>
              )}
            </div>
          </AdminCard>

          <AdminCard title={isPickup ? "Pickup" : "Delivery"} className="pb-5">
            <div className="px-5 font-campton text-sm space-y-2">
              <p className="flex items-center gap-2 text-[#222021] font-medium">
                {isPickup ? <Store className="w-4 h-4 text-[#FF7C36]" /> : <Truck className="w-4 h-4 text-[#FF7C36]" />}
                {isPickup ? "Pickup" : "Delivery"}
              </p>
              {address.lines.length > 0 && (
                <p className="flex items-start gap-2 text-[#222021] font-medium">
                  <MapPin className="w-5 h-5 shrink-0 mt-0.5 text-[#FF7C36]" />
                  <span>
                    {address.lines.map((line, i) => (
                      <span key={i} className="block">{line}</span>
                    ))}
                  </span>
                </p>
              )}
              {order.estimatedDeliveryTime && (
                <p className="text-[#868686]">
                  Estimated {isPickup ? "pickup" : "delivery"}:{" "}
                  <span className="text-[#222021]">{formatDateTime(order.estimatedDeliveryTime)}</span>
                </p>
              )}
              {order.notes && (
                <p className="text-[#868686]">
                  Notes: <span className="text-[#222021]">{order.notes}</span>
                </p>
              )}
              {(order.packedAt || order.pickedUpAt || order.dispatchedAt || order.driver?.assignedAt || order.outForDeliveryAt || order.deliveredAt) && (
                <div className="pt-2 border-t border-[#F0E2D4] space-y-1">
                  {order.packedAt && (
                    <p className="text-[#868686]">Packed: <span className="text-[#222021]">{formatDateTime(order.packedAt)}</span></p>
                  )}
                  {order.pickedUpAt && (
                    <p className="text-[#868686]">Picked up: <span className="text-[#222021]">{formatDateTime(order.pickedUpAt)}</span></p>
                  )}
                  {(order.dispatchedAt || order.outForDeliveryAt) && (
                    <p className="text-[#868686]">Dispatched: <span className="text-[#222021]">{formatDateTime(order.dispatchedAt ?? order.outForDeliveryAt)}</span></p>
                  )}
                  {order.dispatchEta && (
                    <p className="text-[#868686]">ETA: <span className="text-[#222021]">{formatDateTime(order.dispatchEta)}</span></p>
                  )}
                  {order.dispatchNotes && (
                    <p className="text-[#868686]">Dispatch notes: <span className="text-[#222021]">{order.dispatchNotes}</span></p>
                  )}
                  {order.deliveredAt && (
                    <p className="text-[#868686]">Delivered: <span className="text-[#222021]">{formatDateTime(order.deliveredAt)}</span></p>
                  )}
                </div>
              )}
            </div>
          </AdminCard>

          <AdminCard title="Driver" className="pb-5">
            <div className="px-5 font-campton text-sm space-y-3">
              {order.driver?.name ? (
                <p className="text-[#222021]">
                  <span className="font-semibold">{order.driver.name}</span>
                  {order.driver.phone && (
                    <>
                      {" · "}
                      <a href={`tel:${order.driver.phone}`} className="text-[#FF7C36] font-medium hover:underline">
                        {order.driver.phone}
                      </a>
                    </>
                  )}
                  {order.driver.vehicle && (
                    <span className="block text-xs text-[#868686] mt-0.5">Vehicle: {order.driver.vehicle}</span>
                  )}
                  {order.driver.assignedAt && (
                    <span className="block text-xs text-[#868686] mt-0.5">
                      Assigned {formatDateTime(order.driver.assignedAt)}
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-[#868686]">No driver assigned yet.</p>
              )}
              <div className="space-y-2">
                <input
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Driver name"
                  aria-label="Driver name"
                  className={`${adminInputClass} w-full`}
                />
                <input
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="Driver phone"
                  aria-label="Driver phone"
                  type="tel"
                  className={`${adminInputClass} w-full`}
                />
                <button
                  onClick={saveDriver}
                  disabled={assigning}
                  className="min-h-0 w-full rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer disabled:opacity-50"
                >
                  {assigning ? "Saving…" : order.driver?.name ? "Reassign driver" : "Assign driver"}
                </button>
              </div>
            </div>
          </AdminCard>

          <AdminCard title="Bag label" className="pb-5">
            <style>{`
              @media print {
                body.printing-label * { visibility: hidden !important; }
                body.printing-label #order-label, body.printing-label #order-label * {
                  visibility: visible !important;
                }
                body.printing-label #order-label {
                  position: absolute; left: 0; top: 0;
                }
              }
            `}</style>
            <div className="px-5 space-y-3">
              <div id="order-label">
                <OrderLabel order={order} />
              </div>
              <button
                onClick={printLabel}
                className="min-h-0 inline-flex items-center gap-2 rounded-full border border-[#FFD4B3] bg-[#FFF1E4] text-[#C24E12] font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print label
              </button>
              <p className="font-campton text-xs text-[#868686]">
                Scanning the QR opens Dispatch with code {order.shortCode} filled in.
              </p>
            </div>
          </AdminCard>

          <AdminCard title="Notifications" className="pb-5">
            <div className="px-5 font-campton text-sm">
              {order.notifications.length === 0 ? (
                <p className="text-[#868686]">No notifications logged for this order yet.</p>
              ) : (
                <ul className="space-y-2">
                  {order.notifications.map((n, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-2">
                      <span className="capitalize font-medium text-[#222021]">{n.channel}</span>
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                        n.status.toLowerCase() === "sent" || n.status.toLowerCase() === "delivered"
                          ? "bg-green-100 text-green-800 border-green-200"
                          : n.status.toLowerCase() === "skipped"
                            ? "bg-amber-100 text-amber-800 border-amber-200"
                            : n.status.toLowerCase() === "failed"
                              ? "bg-red-100 text-red-700 border-red-200"
                              : "bg-gray-100 text-gray-700 border-gray-200"
                      }`}>
                        {n.status}
                      </span>
                      {n.at && <span className="text-xs text-[#868686]">{formatDateTime(n.at)}</span>}
                      {n.to && <span className="text-xs text-[#868686]">{n.to}</span>}
                      {n.detail && <span className="text-xs text-[#868686]">{n.detail}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/orders"
      className="inline-flex items-center gap-1.5 font-campton text-sm text-[#FF7C36] font-semibold hover:underline mb-4"
    >
      <ArrowLeft className="w-4 h-4" /> Back to orders
    </Link>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-[#868686]">
      <span>{label}</span>
      <span className="text-[#222021]">{value}</span>
    </div>
  );
}
