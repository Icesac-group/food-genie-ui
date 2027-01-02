import { http, setAccessToken, unwrap } from "./http";
import { captureUtm } from "./waitlist";

// First Chop Pack: 3-meal founding tasting pack, $45 founding vs $54 regular,
// 8 packs only. Reserve takes NO payment: cook date is confirmed once the
// licensed kitchen is locked, then holders get a payment link.

export const DISH_OPTIONS = [
  { value: "jollof", label: "Jollof + chicken + plantain" },
  { value: "egusi", label: "Egusi + pounded yam" },
  { value: "beans-yam", label: "Beans & yam" },
  { value: "ewedu", label: "Ewedu + amala + stew" },
] as const;

export interface FirstChopStatus {
  capacity: number; reserved: number; waitlisted: number; remaining: number;
  priceCad: number; regularPriceCad: number; mealsPerPack: number;
}
export interface Reservation {
  id: string; name: string; email: string; phone: string;
  dishInterests: string[]; suggestions?: string | null; allergies?: string | null;
  status: "reserved" | "waitlist"; source?: string;
  utmSource?: string | null; utmMedium?: string | null;
  utmCampaign?: string | null; utmContent?: string | null; createdAt?: string;
}

export async function getFirstChopStatus(): Promise<FirstChopStatus> {
  return unwrap(await http("/first-chop/status"));
}

export interface ReserveInput {
  name: string; email: string; phone: string;
  dishInterests: string[]; suggestions?: string; allergies?: string;
  search?: string;
}

export async function reserveFirstChop(input: ReserveInput): Promise<{
  alreadyReserved: boolean; reservation: Reservation;
}> {
  const params = new URLSearchParams(input.search ?? "");
  const utm = captureUtm(params);
  const body: Record<string, unknown> = {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    dishInterests: input.dishInterests,
    source: "first-chop-page",
    consent: true,
    ...utm,
  };
  const utmContent = params.get("utm_content")?.trim().slice(0, 80);
  if (utmContent) body.utmContent = utmContent;
  if (input.suggestions?.trim()) body.suggestions = input.suggestions.trim();
  if (input.allergies?.trim()) body.allergies = input.allergies.trim();
  return unwrap(await http("/first-chop/reservations", {
    method: "POST", body: JSON.stringify(body),
  }));
}

/** Admin login: password checked server-side against ADMIN_PASSWORD_HASH. */
export async function adminLogin(password: string): Promise<{ email: string; role: string }> {
  const data = unwrap(await http("/admin/login", {
    method: "POST", body: JSON.stringify({ password }),
  }));
  if (!data?.accessToken) throw new Error("Admin login failed. Please try again.");
  setAccessToken(data.accessToken);
  return data.user;
}

export interface ReservationList {
  entries: Reservation[]; totalCount: number; reserved: number;
  waitlisted: number; remaining: number; capacity: number;
  bySource: { source: string; count: number }[];
}

export async function listReservations(): Promise<ReservationList> {
  const data = unwrap(await http("/first-chop/admin/reservations?limit=500"));
  return {
    entries: data?.entries ?? [], totalCount: data?.totalCount ?? 0,
    reserved: data?.reserved ?? 0, waitlisted: data?.waitlisted ?? 0,
    remaining: data?.remaining ?? 0, capacity: data?.capacity ?? 8,
    bySource: data?.bySource ?? [],
  };
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function reservationsToCsv(entries: Reservation[]): string {
  const header = ["name","email","phone","status","dish_interests","suggestions",
    "allergies","source","utm_source","utm_medium","utm_campaign","utm_content","created"];
  const rows = entries.map((e) => [
    e.name, e.email, e.phone, e.status, (e.dishInterests ?? []).join(";"),
    e.suggestions ?? "", e.allergies ?? "", e.source ?? "",
    e.utmSource ?? "", e.utmMedium ?? "", e.utmCampaign ?? "", e.utmContent ?? "",
    e.createdAt ?? "",
  ].map(csvCell).join(","));
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}

/** Count entries by attribution source (utm_source wins over placement). */
export function countBySource(
  entries: { source?: string | null; utmSource?: string | null }[]
): { source: string; count: number }[] {
  const by = new Map<string, number>();
  for (const e of entries) {
    const key = e.utmSource || e.source || "website";
    by.set(key, (by.get(key) ?? 0) + 1);
  }
  return [...by.entries()].map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);
}
