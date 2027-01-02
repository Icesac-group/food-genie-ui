import { http, unwrap } from "./http";

export interface SavedCardInfo {
  id: string; brand: string | null; last4: string | null;
  expMonth: number | null; expYear: number | null;
}

export async function listSavedCards(): Promise<SavedCardInfo[]> {
  return unwrap(await http("/payments/cards"));
}
export async function saveCard(sourceId: string, verificationToken?: string): Promise<SavedCardInfo> {
  return unwrap(await http("/payments/cards", {
    method: "POST",
    body: JSON.stringify({ sourceId, consent: true, verificationToken }),
  }));
}
export async function deleteSavedCard(id: string) {
  return unwrap(await http(`/payments/cards/${id}`, { method: "DELETE" }));
}
/** Amount is never sent: backend charges the server-side order total. */
export async function payForOrder(orderId: string, body: {
  sourceId?: string; savedCardId?: string; saveCard?: boolean; verificationToken?: string;
}) {
  return unwrap(await http(`/payments/orders/${orderId}`, {
    method: "POST", body: JSON.stringify(body),
  }));
}

/** Guest card payment: guestToken from POST /orders/guest authorises the charge. Amount is the server order total, never sent. */
export async function payForGuestOrder(orderId: string, body: {
  sourceId: string; guestToken: string; verificationToken?: string;
}) {
  return unwrap(await http(`/payments/guest/orders/${encodeURIComponent(orderId)}`, {
    method: "POST", body: JSON.stringify(body),
  }));
}
