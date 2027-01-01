import { http, unwrap } from "./http";

// Real backend routes (SubscriptionsController, JWT required).
export async function createSubscription(data: any) { return unwrap(await http("/subscriptions", { method: "POST", body: JSON.stringify(data) })); }
export async function getMySubscriptions() { return unwrap(await http("/subscriptions/my-subscriptions")); }
export async function getSubscription(id: string) { return unwrap(await http(`/subscriptions/${id}`)); }
export async function selectMeals(id: string, data: any) { return unwrap(await http(`/subscriptions/${id}/select-meals`, { method: "POST", body: JSON.stringify(data) })); }
export async function pauseSubscription(id: string) { return unwrap(await http(`/subscriptions/${id}/pause`, { method: "PUT" })); }
export async function resumeSubscription(id: string) { return unwrap(await http(`/subscriptions/${id}/resume`, { method: "PUT" })); }
export async function cancelSubscription(id: string) { return unwrap(await http(`/subscriptions/${id}`, { method: "DELETE" })); }
