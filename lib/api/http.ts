// FoodGenie API client.
// NEXT_PUBLIC_API_URL must include the backend global prefix, e.g.
// http://localhost:4100/api  (NestJS setGlobalPrefix('api')).
const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100/api").replace(/\/$/, "");

function getUrl(endpoint: string): string {
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  // Browser: route through the Next.js rewrite (/api/proxy/* -> API) to avoid CORS.
  // Server (SSR): call the API directly.
  return typeof window === "undefined" ? `${BASE_URL}${path}` : `/api/proxy${path}`;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("accessToken");
}

export function setAccessToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem("accessToken", token);
    document.cookie = `accessToken=${encodeURIComponent(token)}; path=/; max-age=${7 * 24 * 60 * 60}; samesite=lax`;
  } else {
    window.localStorage.removeItem("accessToken");
    document.cookie = "accessToken=; path=/; max-age=0; samesite=lax";
  }
}

/** Backend wraps payloads as { success, data, message }. */
export function unwrap<T = any>(payload: any): T {
  return (payload && typeof payload === "object" && "data" in payload ? payload.data : payload) as T;
}

/** Turn an API error body into a user-facing message (never raw JSON). */
export function parseApiError(status: number, body: string): string {
  let message = "";
  try { message = JSON.parse(body)?.message || ""; } catch { message = body; }
  if (Array.isArray(message)) message = message.join(", ");
  if (status === 503 && /square|payment/i.test(String(message))) {
    return "Card payments are temporarily unavailable due to a payment configuration issue on our server. Your card was not charged. Please try again later or choose another payment option.";
  }
  if (message && typeof message === "string" && message.length < 300) return message;
  return status >= 500
    ? "Something went wrong on our server. Please try again in a moment."
    : `Request failed (${status}). Please check and try again.`;
}

export async function http<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(getUrl(endpoint), {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const message = await res.text().catch(() => "Unknown error");
    throw new Error(parseApiError(res.status, message));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
