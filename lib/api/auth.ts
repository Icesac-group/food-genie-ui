import { http, setAccessToken, unwrap } from "./http";

export interface AuthResult { user: { id: string; name: string; email: string; role: string }; token: string }

export async function login(data: { email: string; password: string }): Promise<AuthResult> {
  const result = unwrap<AuthResult>(await http("/auth/login", { method: "POST", body: JSON.stringify(data) }));
  if (result?.token) setAccessToken(result.token);
  return result;
}

export async function register(data: { name: string; email: string; password: string; phone?: string; address?: string }): Promise<AuthResult> {
  const result = unwrap<AuthResult>(await http("/auth/register", { method: "POST", body: JSON.stringify(data) }));
  if (result?.token) setAccessToken(result.token);
  return result;
}

export function logout() { setAccessToken(null); }

// Backend route is spelled /auth/forget-password.
export async function forgotPassword(email: string) {
  return http("/auth/forget-password", { method: "POST", body: JSON.stringify({ email }) });
}
