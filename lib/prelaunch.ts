/**
 * Pre-launch gating (pure logic, unit-tested in __tests__/prelaunch.test.ts).
 *
 * Env flags (set in Vercel, then redeploy):
 *   PRELAUNCH_MODE=true            gate the main site until launch
 *   WAITLIST_HOST=waitlist.foodgeniemeals.ca   public waitlist subdomain
 *   PREVIEW_PASSWORD=<secret>      team preview bypass via /coming-soon?preview=…
 *                                  (or the form on the coming-soon page)
 *
 * Behaviour while PRELAUNCH_MODE is on:
 *   - WAITLIST_HOST serves only the coming-soon/waitlist landing (+ legal pages).
 *   - Unknown paths return a true 404 (branded app/not-found.tsx) on both
 *     hosts instead of soft-404ing as the landing or a waitlist redirect.
 *   - Every other host redirects public visitors on known paths to the
 *     waitlist host.
 *   - Signed-in users (accessToken cookie) and preview-cookie holders pass,
 *     so admin/customer testing keeps working on the main domain.
 *   - /api/* (proxy + health) is never gated.
 *   - The waitlist host IS indexable pre-launch (approved Jan 1 2027):
 *     robots allow + waitlist sitemap + indexable landing metadata, while
 *     the main site stays gated and noindex.
 * Turning PRELAUNCH_MODE off restores the normal site everywhere.
 */
export const PREVIEW_COOKIE = "fg_preview";

export interface PrelaunchEnv {
  [key: string]: unknown;
  PRELAUNCH_MODE?: unknown;
  WAITLIST_HOST?: unknown;
  PREVIEW_PASSWORD?: unknown;
}

/** Coerce env/host values defensively: non-strings must never crash. */
export function envString(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function prelaunchEnabled(env: PrelaunchEnv): boolean {
  return /^(1|true|yes|on)$/i.test(envString(env?.PRELAUNCH_MODE).trim());
}

export function waitlistHost(env: PrelaunchEnv): string {
  return (envString(env?.WAITLIST_HOST).trim() || "waitlist.foodgeniemeals.ca")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

export function normalizeHost(host: unknown): string {
  return (typeof host === "string" ? host : "").trim().toLowerCase().split(":")[0];
}

export function isWaitlistHost(host: unknown, env: PrelaunchEnv): boolean {
  const h = normalizeHost(host);
  return h !== "" && h === waitlistHost(env);
}

/** Paths the public may always reach during pre-launch (legal + landing). */
const PRELAUNCH_PUBLIC = new Set([
  "/coming-soon",
  "/first-chop",
  "/privacy",
  "/terms",
  "/cookies",
  "/refund",
  "/contact",
  "/faqs",
]);

/**
 * Every real app route, so unknown paths can 404 instead of being treated
 * as gated pages. Keep in sync with the app page files when adding a route:
 * a route missing here is treated as unknown (404 while gated for public
 * visitors, and no auth-guard redirect after launch). Dynamic meal and
 * admin segments are matched by pattern.
 */
const KNOWN_ROUTES = new Set([
  "/",
  "/about",
  "/about-us",
  "/account/favourites",
  "/account/subscribe",
  "/careers",
  "/coming-soon",
  "/contact",
  "/cookies",
  "/faqs",
  "/first-chop",
  "/home",
  "/how-it-works",
  "/login",
  "/meals",
  "/order-confirmation",
  "/order-lookup",
  "/privacy",
  "/refund",
  "/signup",
  "/story",
  "/subscribe",
  "/terms",
  "/weekly-menu",
]);

export function isKnownRoute(pathname: string): boolean {
  if (KNOWN_ROUTES.has(pathname)) return true;
  if (/^\/meals\/[a-zA-Z0-9]+$/.test(pathname)) return true;
  // Admin shell renders its own guard; backend verifies JWT role.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname === "/api" || pathname.startsWith("/api/")) return true;
  return isStaticAssetPath(pathname);
}

/**
 * Public-folder assets (logo, OG image) and other file-like paths. These
 * must serve (or 404 from the filesystem) on both hosts, never rewrite to
 * the landing or redirect to the waitlist.
 */
export function isStaticAssetPath(pathname: string): boolean {
  if (pathname.startsWith("/images/")) return true;
  return /\.(?:png|jpe?g|webp|svg|ico|gif|avif|txt|xml|json|webmanifest|css|js|map|woff2?|ttf|otf)$/i.test(
    pathname
  );
}

export type PrelaunchDecision =
  | { action: "pass" }
  | { action: "rewrite-coming-soon" }
  | { action: "not-found" }
  | { action: "redirect-waitlist"; url: string };

export function prelaunchDecision(input: {
  host: string | null | undefined;
  pathname: string;
  search?: string;
  hasAccessToken: boolean;
  hasPreviewCookie: boolean;
  env: PrelaunchEnv;
}): PrelaunchDecision {
  const { pathname, env } = input;
  if (!prelaunchEnabled(env)) return { action: "pass" };
  // API proxy + health must never be gated.
  if (pathname.startsWith("/api/") || pathname === "/api") return { action: "pass" };
  // Public assets (logo, OG image) serve on both hosts.
  if (isStaticAssetPath(pathname)) return { action: "pass" };

  const onWaitlist = isWaitlistHost(input.host, env);
  const bypass = input.hasAccessToken || input.hasPreviewCookie;

  if (onWaitlist) {
    // Root shows the landing, preserving UTM params for attribution.
    if (pathname === "/") return { action: "rewrite-coming-soon" };
    if (PRELAUNCH_PUBLIC.has(pathname)) return { action: "pass" };
    // Admin login + dashboard bypass the gate on the waitlist host too;
    // the backend verifies the admin JWT on every admin endpoint.
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return { action: "pass" };
    // Anything else on the waitlist host, unknown paths and main-site-only
    // pages alike (/login, /meals, ...), is a true 404 rather than a
    // soft-404 copy of the landing.
    return { action: "not-found" };
  }

  if (bypass) return { action: "pass" };
  if (pathname === "/coming-soon") return { action: "pass" };
  // Admin bypasses the gate on every host (login page included).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return { action: "pass" };
  // First Chop reserve lives on the waitlist host pre-launch.
  if (pathname === "/first-chop") {
    return { action: "redirect-waitlist", url: `https://${waitlistHost(env)}/first-chop${input.search ?? ""}` };
  }
  // Unknown paths 404 on the main host too; only known gated pages
  // redirect public visitors to the waitlist.
  if (!isKnownRoute(pathname)) return { action: "not-found" };
  const search = input.search ?? "";
  return {
    action: "redirect-waitlist",
    url: `https://${waitlistHost(env)}/${search}`,
  };
}

/** Constant-time-ish comparison for the preview password. */
export function previewPasswordMatches(
  supplied: string | null | undefined,
  env: PrelaunchEnv
): boolean {
  const expected = envString(env?.PREVIEW_PASSWORD).trim();
  if (!expected || !supplied) return false;
  if (supplied.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

/** Canonical public waitlist origin, e.g. https://waitlist.foodgeniemeals.ca */
export function waitlistUrl(env: PrelaunchEnv): string {
  return `https://${waitlistHost(env)}`;
}

/**
 * True when this request is the public waitlist landing during pre-launch
 * and may be indexed. Main-domain requests are never indexable pre-launch.
 */
export function isIndexableWaitlistRequest(
  host: unknown,
  env: PrelaunchEnv
): boolean {
  return prelaunchEnabled(env) && isWaitlistHost(host, env);
}
