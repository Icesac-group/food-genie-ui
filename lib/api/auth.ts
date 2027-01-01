import { http, setAccessToken, unwrap } from "./http";

export interface AuthResult { user: { id: string; name: string; email: string; role: string }; token: string }

export interface AuthUser { id: string; name: string; email: string; role: string }

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.localStorage.getItem("authUser") || "null"); } catch { return null; }
}

function storeSession(result: AuthResult) {
  if (result?.token) setAccessToken(result.token);
  if (result?.user && typeof window !== "undefined") {
    window.localStorage.setItem("authUser", JSON.stringify(result.user));
  }
}

export async function login(data: { email: string; password: string }): Promise<AuthResult> {
  const result = unwrap<AuthResult>(await http("/auth/login", { method: "POST", body: JSON.stringify(data) }));
  storeSession(result);
  return result;
}

/** Verify the stored token against the API; clears it if expired/invalid. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { getAccessToken } = await import("./http");
  if (!getAccessToken()) return null;
  try {
    const user = unwrap<AuthUser>(await http("/users/profile"));
    if (user && typeof window !== "undefined") {
      window.localStorage.setItem("authUser", JSON.stringify(user));
    }
    return user ?? null;
  } catch {
    logout();
    return null;
  }
}

export async function register(data: { name: string; email: string; password: string; phone?: string; address?: string }): Promise<AuthResult> {
  const result = unwrap<AuthResult>(await http("/auth/register", { method: "POST", body: JSON.stringify(data) }));
  storeSession(result);
  return result;
}

export function logout() {
  setAccessToken(null);
  if (typeof window !== "undefined") window.localStorage.removeItem("authUser");
}

// Backend route is spelled /auth/forget-password.
export async function forgotPassword(email: string) {
  return http("/auth/forget-password", { method: "POST", body: JSON.stringify({ email }) });
}
