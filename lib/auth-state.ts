import { getAccessToken } from "./api/http";

export interface AuthState { email: string; role: string; sub: string }

/** Decode (not verify) the JWT payload for UI state only; backend verifies. */
export function getAuthState(): AuthState | null {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    if (!payload.email) return null;
    return { email: payload.email, role: payload.role || "customer", sub: payload.sub || "" };
  } catch { return null; }
}
