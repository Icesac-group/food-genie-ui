import { http, unwrap } from "./http";

// ── Admin API client ─────────────────────────────────────────────────────────
// Codes against the admin backend contract. Parsing is deliberately tolerant:
// list payloads may be a bare array or wrapped ({ orders: [...] }, paginated
// { data: [...] }, ...), populated refs may be objects or bare ids, and a few
// field names have historical variants (availability / isAvailable / available,
// expMonth / expiryMonth). Money is always integer cents.

export type OrderStatus =
  | "pending"
  | "paid"
  | "confirmed"
  | "preparing"
  | "packed"
  | "picked_up"
  | "dispatched"
  | "out_for_delivery"
  | "delivered"
  | "completed"
  | "canceled";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "paid",
  "confirmed",
  "preparing",
  "packed",
  "picked_up",
  "dispatched",
  "out_for_delivery",
  "delivered",
  "completed",
  "canceled",
];

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded", "unpaid"] as const;

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  paid: "Paid",
  confirmed: "Confirmed",
  preparing: "Preparing",
  packed: "Packed",
  picked_up: "Picked up",
  dispatched: "Dispatched",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  completed: "Completed",
  canceled: "Canceled",
  cancelled: "Canceled",
};

// Tailwind badge classes per status (brand orange for in-flight states).
export const STATUS_BADGE_CLASSES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  paid: "bg-sky-100 text-sky-800 border-sky-200",
  confirmed: "bg-[#FFE8D9] text-[#C24E12] border-[#FFD4B3]",
  preparing: "bg-[#FFE8D9] text-[#C24E12] border-[#FFD4B3]",
  packed: "bg-amber-100 text-amber-800 border-amber-200",
  picked_up: "bg-sky-100 text-sky-800 border-sky-200",
  dispatched: "bg-violet-100 text-violet-800 border-violet-200",
  out_for_delivery: "bg-violet-100 text-violet-800 border-violet-200",
  delivered: "bg-green-100 text-green-800 border-green-200",
  completed: "bg-green-100 text-green-800 border-green-200",
  canceled: "bg-red-100 text-red-700 border-red-200",
  cancelled: "bg-red-100 text-red-700 border-red-200",
};

export const PAYMENT_BADGE_CLASSES: Record<string, string> = {
  paid: "bg-green-100 text-green-800 border-green-200",
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  unpaid: "bg-amber-100 text-amber-800 border-amber-200",
  failed: "bg-red-100 text-red-700 border-red-200",
  refunded: "bg-gray-100 text-gray-700 border-gray-200",
};

const TRANSITIONS: Record<string, OrderStatus[]> = {
  pending: ["confirmed", "canceled"],
  paid: ["confirmed", "preparing", "canceled"],
  confirmed: ["preparing", "canceled"],
  preparing: ["packed", "canceled"],
  packed: ["picked_up", "canceled"],
  picked_up: ["dispatched"],
  dispatched: ["delivered"],
  out_for_delivery: ["delivered"],
  delivered: [],
  completed: [],
  canceled: [],
  cancelled: [],
};

/** Allowed next statuses for an order; terminal/unknown statuses return []. */
export function nextStatuses(status: string | null | undefined): OrderStatus[] {
  if (!status) return [];
  return [...(TRANSITIONS[status.toLowerCase()] ?? [])];
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return "Unknown";
  return (
    STATUS_LABELS[status.toLowerCase()] ??
    status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

// ── Formatting helpers ───────────────────────────────────────────────────────

/** Integer cents -> "$12.34". Null/undefined/NaN render as an em dash. */
export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || Number.isNaN(Number(cents))) return "—";
  const value = Number(cents);
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(Math.round(value));
  const dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const remainder = (abs % 100).toString().padStart(2, "0");
  return `${sign}$${dollars}.${remainder}`;
}

export interface ParsedAddress {
  street?: string;
  unit?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  buzzer?: string;
  instructions?: string;
  /** Human-readable lines, ready to render. Empty when there is no address. */
  lines: string[];
  /** Single-line summary ("" when there is no address). */
  formatted: string;
}

/**
 * deliveryAddress may be a JSON string
 * ({street,city,province,postalCode,unit,buzzer,...}), a plain-text string,
 * an already-parsed object, or missing. Parse defensively; never throw.
 */
export function parseAddress(input: unknown): ParsedAddress {
  const empty: ParsedAddress = { lines: [], formatted: "" };
  if (input === null || input === undefined) return empty;

  let obj: Record<string, any> | null = null;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return empty;
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object") obj = parsed;
      } catch {
        obj = null;
      }
    }
    if (!obj) return { lines: [trimmed], formatted: trimmed };
  } else if (typeof input === "object") {
    obj = input as Record<string, any>;
  } else {
    return empty;
  }

  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const v = obj![key];
      if (typeof v === "string" && v.trim()) return v.trim();
      if (typeof v === "number") return String(v);
    }
    return undefined;
  };

  const street = pick("street", "address", "addressLine1", "line1");
  const unit = pick("unit", "apartment", "apt", "suite", "addressLine2", "line2");
  const city = pick("city");
  const province = pick("province", "state");
  const postalCode = pick("postalCode", "postal_code", "zip", "zipCode");
  const buzzer = pick("buzzer", "buzzerCode");
  const instructions = pick("instructions", "deliveryInstructions", "notes");

  const lines: string[] = [];
  if (street) lines.push(unit ? `${street}, Unit ${unit}` : street);
  else if (unit) lines.push(`Unit ${unit}`);
  const cityLine = [city, province, postalCode].filter(Boolean).join(", ").replace(/, ([A-Z0-9]{3})/, " $1");
  if (cityLine) lines.push(cityLine);
  if (buzzer) lines.push(`Buzzer: ${buzzer}`);
  if (instructions) lines.push(instructions);

  if (lines.length === 0) {
    // Object with none of the known fields: fall back to any string values.
    const values = Object.values(obj).filter((v): v is string => typeof v === "string" && !!v.trim());
    if (values.length) return { lines: [values.join(", ")], formatted: values.join(", ") };
    return empty;
  }
  return { street, unit, city, province, postalCode, buzzer, instructions, lines, formatted: lines.join(", ") };
}

export function shortId(id: string | null | undefined): string {
  if (!id) return "—";
  const s = String(id);
  return s.length > 8 ? `#${s.slice(-6).toUpperCase()}` : `#${s.toUpperCase()}`;
}

export function formatDate(value: string | number | Date | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string | number | Date | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-CA", {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

/** Extract a readable message from an http() error ("API Error (400): {...}"). */
export function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "Something went wrong");
  const match = raw.match(/^API Error \((\d+)\):\s*([\s\S]*)$/);
  if (!match) return raw;
  const [, status, body] = match;
  try {
    const parsed = JSON.parse(body);
    const msg = Array.isArray(parsed?.message) ? parsed.message.join(", ") : parsed?.message;
    if (msg) return `${msg} (${status})`;
  } catch { /* body was not JSON */ }
  return body && body.length < 200 ? `${body} (${status})` : `Request failed (${status})`;
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface AdminCustomerRef {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
}

export interface AdminOrderItem {
  mealName: string;
  quantity: number;
  price: number; // cents, per unit
}

export interface StatusHistoryEntry {
  status: string;
  at?: string;
  by?: string;
  note?: string;
}

export interface OrderDriver {
  name?: string;
  phone?: string;
  vehicle?: string;
  assignedAt?: string;
}

export interface NotificationEntry {
  channel: string; // email | sms | ...
  status: string; // sent | skipped | failed | pending | ...
  at?: string;
  to?: string;
  detail?: string;
}

export interface AdminOrder {
  _id: string;
  shortCode: string;
  notifications: NotificationEntry[];
  driver?: OrderDriver;
  packedAt?: string;
  pickedUpAt?: string;
  dispatchedAt?: string;
  dispatchEta?: string;
  dispatchNotes?: string;
  outForDeliveryAt?: string;
  deliveredAt?: string;
  customer: AdminCustomerRef;
  items: AdminOrderItem[];
  totalAmount?: number;
  subtotalAmount?: number;
  deliveryFee?: number;
  fulfillmentMethod?: string;
  paymentStatus?: string;
  status: string;
  deliveryAddress?: unknown;
  notes?: string;
  estimatedDeliveryTime?: string;
  createdAt?: string;
  statusHistory: StatusHistoryEntry[];
  raw: any;
}

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  ordersToday: number;
  ordersThisWeek: number;
  revenueTodayCents: number;
  revenueThisWeekCents: number;
  revenueTotalCents: number;
  byStatus: Record<string, number>;
}

export interface AdminUser {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  isActive?: boolean;
  createdAt?: string;
  raw: any;
}

export interface SavedCard {
  brand?: string;
  last4?: string;
  expiryMonth?: number;
  expiryYear?: number;
}

export interface AdminUserDetail {
  user: AdminUser;
  orders: AdminOrder[];
  subscriptions: AdminSubscription[];
  savedCards: SavedCard[];
}

export interface AdminSubscription {
  _id: string;
  customer: AdminCustomerRef;
  status?: string;
  plan?: string;
  mealsPerWeek?: number;
  amountCents?: number;
  startDate?: string;
  nextDate?: string;
  endDate?: string;
  createdAt?: string;
  raw: any;
}

export interface AdminMeal {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  price: number; // cents
  isAvailable: boolean;
  image?: string;
  raw: any;
}

// ── Tolerant normalisers ─────────────────────────────────────────────────────

/** Pull an array out of a bare array or a wrapped/paginated payload. */
export function asArray(payload: any, ...keys: string[]): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of [...keys, "data", "items", "results"]) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

function customerRef(ref: any, fallback?: any): AdminCustomerRef {
  const src = ref && typeof ref === "object" ? ref : fallback && typeof fallback === "object" ? fallback : null;
  if (src) {
    return {
      _id: src._id ?? src.id,
      name: src.name,
      email: src.email,
      phone: src.phone,
    };
  }
  return { _id: typeof ref === "string" ? ref : undefined };
}

export function normalizeOrder(raw: any): AdminOrder {
  const items = asArray(raw?.items).map((item: any) => ({
    mealName: item?.mealName ?? item?.name ?? item?.meal?.name ?? "Meal",
    quantity: Number(item?.quantity ?? 1) || 1,
    price: Number(item?.price ?? item?.unitPrice ?? 0) || 0,
  }));
  const driverRaw = raw?.driver && typeof raw.driver === "object" ? raw.driver : null;
  const id = String(raw?._id ?? raw?.id ?? "");
  return {
    _id: id,
    shortCode: String(raw?.shortCode ?? raw?.code ?? raw?.dispatchCode ?? id.slice(-8)).toUpperCase(),
    notifications: extractNotifications(
      raw?.notifications ?? raw?.notificationLog ?? raw?.notificationHistory
    ),
    driver: driverRaw || raw?.driverName
      ? {
          name: driverRaw?.name ?? raw?.driverName,
          phone: driverRaw?.phone ?? raw?.driverPhone,
          vehicle: driverRaw?.vehicle ?? raw?.driverVehicle,
          assignedAt: driverRaw?.assignedAt ?? raw?.assignedAt ?? raw?.driverAssignedAt,
        }
      : undefined,
    packedAt: raw?.packedAt,
    pickedUpAt: raw?.pickedUpAt,
    dispatchedAt: raw?.dispatchedAt,
    dispatchEta: raw?.dispatchEta,
    dispatchNotes: raw?.dispatchNotes,
    outForDeliveryAt: raw?.outForDeliveryAt,
    deliveredAt: raw?.deliveredAt,
    customer: customerRef(raw?.userId, raw?.user ?? raw?.customer),
    items,
    totalAmount: raw?.totalAmount ?? raw?.total,
    subtotalAmount: raw?.subtotalAmount ?? raw?.subtotal,
    deliveryFee: raw?.deliveryFee,
    fulfillmentMethod: raw?.fulfillmentMethod ?? raw?.fulfillment,
    paymentStatus: raw?.paymentStatus,
    status: raw?.status ?? "pending",
    deliveryAddress: raw?.deliveryAddress ?? raw?.address,
    notes: raw?.notes ?? raw?.note,
    estimatedDeliveryTime: raw?.estimatedDeliveryTime ?? raw?.estimatedDelivery,
    createdAt: raw?.createdAt,
    statusHistory: asArray(raw?.statusHistory).map((h: any) => ({
      status: h?.status ?? "",
      at: h?.at ?? h?.createdAt ?? h?.timestamp,
      by: typeof h?.by === "string" ? h.by : h?.by?.name ?? h?.by?.email,
      note: h?.note,
    })),
    raw,
  };
}

export function normalizeUser(raw: any): AdminUser {
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    name: raw?.name,
    email: raw?.email,
    phone: raw?.phone,
    role: raw?.role,
    isActive: raw?.isActive ?? raw?.active,
    createdAt: raw?.createdAt,
    raw,
  };
}

export function normalizeCard(raw: any): SavedCard {
  return {
    brand: raw?.brand ?? raw?.cardBrand,
    last4: raw?.last4 ? String(raw.last4) : undefined,
    expiryMonth: raw?.expiryMonth ?? raw?.expMonth,
    expiryYear: raw?.expiryYear ?? raw?.expYear,
  };
}

export function normalizeSubscription(raw: any): AdminSubscription {
  const planRaw = raw?.planName ?? raw?.plan ?? raw?.planType ?? raw?.subscriptionPlan;
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    customer: customerRef(raw?.userId, raw?.user ?? raw?.customer),
    status: raw?.status,
    plan: typeof planRaw === "string" ? planRaw : planRaw?.name,
    mealsPerWeek: raw?.mealsPerWeek ?? raw?.mealsCount ?? planRaw?.mealsPerWeek,
    amountCents: raw?.amountCents ?? raw?.totalAmount ?? raw?.amount ?? raw?.price,
    startDate: raw?.startDate ?? raw?.startsAt,
    nextDate: raw?.nextDeliveryDate ?? raw?.nextBillingDate ?? raw?.nextDelivery ?? raw?.renewalDate,
    endDate: raw?.endDate ?? raw?.endsAt,
    createdAt: raw?.createdAt,
    raw,
  };
}

export function normalizeMealAdmin(raw: any): AdminMeal {
  const available = raw?.isAvailable ?? raw?.available ?? raw?.availability;
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    name: raw?.name ?? "Untitled meal",
    description: raw?.description,
    category: typeof raw?.category === "string" ? raw.category : raw?.category?.name,
    price: Number(raw?.price ?? 0) || 0,
    isAvailable: available !== false,
    image: raw?.image ?? raw?.imageUrl,
    raw,
  };
}

export function customerLabel(ref: AdminCustomerRef | undefined): string {
  return ref?.name || ref?.email || "Unknown customer";
}

export function orderItemsCount(order: AdminOrder): number {
  return order.items.reduce((sum, i) => sum + i.quantity, 0);
}

// ── Stats fallback ───────────────────────────────────────────────────────────

/** Derive overview stats from an orders list (used when /orders/admin/stats is unavailable). */
export function deriveStats(orders: AdminOrder[], now = new Date()): AdminStats {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7)); // Monday

  const byStatus: Record<string, number> = {};
  let ordersToday = 0, ordersThisWeek = 0;
  let revenueTodayCents = 0, revenueThisWeekCents = 0, revenueTotalCents = 0;

  for (const order of orders) {
    byStatus[order.status] = (byStatus[order.status] ?? 0) + 1;
    const created = order.createdAt ? new Date(order.createdAt) : null;
    const revenue = order.status === "canceled" || order.status === "cancelled"
      ? 0
      : Number(order.totalAmount ?? 0) || 0;
    revenueTotalCents += revenue;
    if (created && !Number.isNaN(created.getTime())) {
      if (created >= startOfToday) { ordersToday += 1; revenueTodayCents += revenue; }
      if (created >= startOfWeek) { ordersThisWeek += 1; revenueThisWeekCents += revenue; }
    }
  }

  return {
    totalOrders: orders.length,
    pendingOrders: byStatus["pending"] ?? 0,
    ordersToday,
    ordersThisWeek,
    revenueTodayCents,
    revenueThisWeekCents,
    revenueTotalCents,
    byStatus,
  };
}

function normalizeStats(raw: any): AdminStats {
  const num = (v: any) => Number(v ?? 0) || 0;
  return {
    totalOrders: num(raw?.totalOrders),
    pendingOrders: num(raw?.pendingOrders),
    ordersToday: num(raw?.ordersToday),
    ordersThisWeek: num(raw?.ordersThisWeek),
    revenueTodayCents: num(raw?.revenueTodayCents),
    revenueThisWeekCents: num(raw?.revenueThisWeekCents),
    revenueTotalCents: num(raw?.revenueTotalCents),
    byStatus: raw?.byStatus && typeof raw.byStatus === "object" ? raw.byStatus : {},
  };
}

// ── API calls ────────────────────────────────────────────────────────────────

export interface OrderFilters {
  status?: string;
  paymentStatus?: string;
  search?: string;
  from?: string;
  to?: string;
  userId?: string;
}

export async function listAdminOrders(filters: OrderFilters = {}): Promise<AdminOrder[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  const data = unwrap(await http(`/orders${qs ? `?${qs}` : ""}`));
  return asArray(data, "orders").map(normalizeOrder);
}

export async function getAdminOrder(id: string): Promise<AdminOrder> {
  const data = unwrap(await http(`/orders/${encodeURIComponent(id)}`));
  return normalizeOrder(data?.order ?? data);
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<AdminOrder | null> {
  const data = unwrap(await http(`/orders/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  }));
  const order = data?.order ?? data;
  return order && (order._id || order.id) ? normalizeOrder(order) : null;
}

export async function getAdminStats(): Promise<AdminStats> {
  const data = unwrap(await http("/orders/admin/stats"));
  return normalizeStats(data?.stats ?? data);
}

export async function listAdminUsers(search?: string): Promise<AdminUser[]> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : "";
  const data = unwrap(await http(`/users${qs}`));
  return asArray(data, "users").map(normalizeUser);
}

export async function getAdminUserDetail(id: string): Promise<AdminUserDetail> {
  const data = unwrap(await http(`/users/${encodeURIComponent(id)}`));
  const userRaw = data?.user ?? data;
  let savedCards = asArray(data?.savedCards ?? data?.cards, "savedCards", "cards").map(normalizeCard);
  if (savedCards.length === 0) {
    // Cards may live on the payments admin route instead; absence is fine.
    try {
      const cardsData = unwrap(await http(`/payments/admin/cards/${encodeURIComponent(id)}`));
      savedCards = asArray(cardsData, "savedCards", "cards").map(normalizeCard);
    } catch { /* no cards endpoint — show none */ }
  }
  return {
    user: normalizeUser(userRaw),
    orders: asArray(data?.orders, "orders").map(normalizeOrder),
    subscriptions: asArray(data?.subscriptions, "subscriptions").map(normalizeSubscription),
    savedCards,
  };
}

export async function listAdminSubscriptions(): Promise<AdminSubscription[]> {
  const data = unwrap(await http("/subscriptions"));
  return asArray(data, "subscriptions").map(normalizeSubscription);
}

export async function listAdminMeals(): Promise<AdminMeal[]> {
  try {
    const data = unwrap(await http("/meals/admin/all"));
    return asArray(data, "meals").map(normalizeMealAdmin);
  } catch (err) {
    // Older backend without the admin route: fall back to the public list.
    if (err instanceof Error && /\(404\)/.test(err.message)) {
      const data = unwrap(await http("/meals"));
      return asArray(data, "meals").map(normalizeMealAdmin);
    }
    throw err;
  }
}

export async function updateMealPrice(id: string, priceCents: number): Promise<void> {
  await http(`/meals/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ price: priceCents }),
  });
}

export async function toggleMealAvailability(id: string): Promise<boolean | null> {
  const data = unwrap(await http(`/meals/${encodeURIComponent(id)}/toggle-availability`, {
    method: "PATCH",
  }));
  const meal = data?.meal ?? data;
  const available = meal?.isAvailable ?? meal?.available ?? meal?.availability;
  return typeof available === "boolean" ? available : null;
}

export async function assignDriver(
  id: string,
  driver: { name: string; phone: string }
): Promise<AdminOrder | null> {
  const data = unwrap(await http(`/orders/${encodeURIComponent(id)}/driver`, {
    method: "PATCH",
    body: JSON.stringify(driver),
  }));
  const order = data?.order ?? data;
  return order && (order._id || order.id) ? normalizeOrder(order) : null;
}

// ── Delivery run ─────────────────────────────────────────────────────────────

export interface DeliveryRunGroup {
  key: string;
  label: string;
  stops: AdminOrder[];
}

/**
 * GET /orders/admin/delivery-run?date=YYYY-MM-DD. Tolerant of shapes:
 * { groups: [{ area, driver, orders|stops }] }, { stops: [...] }, or a bare
 * orders array (grouped client-side by driver, unassigned last).
 */
export async function getDeliveryRun(date: string): Promise<DeliveryRunGroup[]> {
  const data = unwrap(await http(`/orders/admin/delivery-run?date=${encodeURIComponent(date)}`));

  const groupsRaw = asArray(data?.groups ?? data?.runs, "groups", "runs");
  if (groupsRaw.length > 0) {
    return groupsRaw.map((group: any, i: number) => {
      const driverName =
        typeof group?.driver === "string" ? group.driver : group?.driver?.name ?? group?.driverName;
      const area = group?.area ?? group?.zone ?? group?.city;
      const label =
        group?.label ?? ([area, driverName].filter(Boolean).join(" — ") || `Run ${i + 1}`);
      return {
        key: `${label}-${i}`,
        label,
        stops: asArray(group?.stops ?? group?.orders, "stops", "orders").map(normalizeOrder),
      };
    });
  }

  const stops = asArray(data, "stops", "orders", "deliveryRun").map(normalizeOrder);
  const byDriver = new Map<string, AdminOrder[]>();
  for (const stop of stops) {
    const key = stop.driver?.name || "Unassigned";
    byDriver.set(key, [...(byDriver.get(key) ?? []), stop]);
  }
  return [...byDriver.entries()]
    .sort(([a], [b]) => (a === "Unassigned" ? 1 : b === "Unassigned" ? -1 : a.localeCompare(b)))
    .map(([label, groupStops]) => ({ key: label, label, stops: groupStops }));
}

/**
 * Notification status in whatever shape the backend returns it:
 * [{channel,status,at,to}], {email:{status},sms:"skipped"}, {emailStatus,...}.
 * Unknown/absent stays empty so the UI can say so honestly.
 */
export function extractNotifications(raw: any): NotificationEntry[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((entry: any) => ({
      channel: entry?.channel ?? entry?.type ?? entry?.via ?? "notification",
      status: entry?.status ?? entry?.state ?? "unknown",
      at: entry?.at ?? entry?.sentAt ?? entry?.createdAt,
      to: entry?.to ?? entry?.recipient,
      detail: entry?.detail ?? entry?.error ?? entry?.reason ?? entry?.message,
    }));
  }
  if (typeof raw === "object") {
    const entries: NotificationEntry[] = [];
    for (const channel of ["email", "sms", "push", "whatsapp"]) {
      const value = raw[channel] ?? raw[`${channel}Status`] ?? raw[`${channel}Notification`];
      if (value === undefined || value === null) continue;
      if (typeof value === "string") entries.push({ channel, status: value });
      else if (typeof value === "boolean") entries.push({ channel, status: value ? "sent" : "skipped" });
      else entries.push({
        channel,
        status: value.status ?? value.state ?? "unknown",
        at: value.at ?? value.sentAt,
        to: value.to ?? value.recipient,
        detail: value.detail ?? value.error ?? value.reason ?? value.message,
      });
    }
    return entries;
  }
  return [];
}

export type DispatchStage = "packed" | "picked_up" | "dispatched";

export interface DispatchDetails {
  driverName: string;
  driverPhone: string;
  driverVehicle?: string;
  eta?: string;
  notes?: string;
}

export interface DispatchResult {
  order: AdminOrder;
  notifications: NotificationEntry[];
  alreadyAtStage?: boolean;
}

/**
 * POST /orders/admin/dispatch { code, stage, ...details }
 * Flow: preparing -> packed -> picked_up -> dispatched -> delivered.
 * Dispatching requires driver name + phone; vehicle/ETA/notes optional.
 */
export async function advanceDispatchStage(
  code: string,
  stage: DispatchStage,
  details?: DispatchDetails
): Promise<DispatchResult> {
  const data = unwrap(await http("/orders/admin/dispatch", {
    method: "POST",
    body: JSON.stringify({
      code: code.trim().toUpperCase(),
      stage,
      ...(stage === "dispatched" && details
        ? {
            driverName: details.driverName.trim(),
            driverPhone: details.driverPhone.trim(),
            driverVehicle: details.driverVehicle?.trim() || undefined,
            eta: details.eta || undefined,
            notes: details.notes?.trim() || undefined,
          }
        : {}),
    }),
  }));
  const order = normalizeOrder(data?.order ?? data);
  const notifications = extractNotifications(
    data?.notifications ?? data?.notification ?? data?.notificationStatus
  );
  return {
    order,
    notifications: notifications.length > 0 ? notifications : order.notifications,
    alreadyAtStage: data?.alreadyAtStage,
  };
}

export async function dispatchOrder(code: string, details: DispatchDetails): Promise<DispatchResult> {
  return advanceDispatchStage(code, "dispatched", details);
}

/** Pull a dispatch code out of scanned text (bare code or dispatch URL). */
export function extractDispatchCode(scanned: string): string {
  const text = scanned.trim();
  try {
    const url = new URL(text);
    const fromParam = url.searchParams.get("code");
    if (fromParam) return fromParam.trim().toUpperCase();
  } catch { /* not a URL */ }
  return text.toUpperCase();
}
