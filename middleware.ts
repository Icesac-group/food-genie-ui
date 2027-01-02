import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  PREVIEW_COOKIE,
  isIndexableWaitlistRequest,
  isKnownRoute,
  isStaticAssetPath,
  prelaunchDecision,
  prelaunchEnabled,
  previewPasswordMatches,
} from "@/lib/prelaunch";

const publicRoutes = [
  "/login",
  "/signup",
  "/home",
  "/verify-email",
  "/contact",
  "/about-us",
  "/about",
  "/story",
  "/privacy",
  "/terms",
  "/cookies",
  "/refund",
  "/careers",
  "/faqs",
  "/how-it-works",
  "/weekly-menu",
  "/meals",
  "/meals/*",
  "/subscribe",
  "/order-confirmation",
  "/order-lookup",
  "/coming-soon",
  "/first-chop",
];

function isPublic(pathname: string): boolean {
  if (publicRoutes.includes(pathname)) return true;
  if (pathname.match(/^\/meals\/[a-zA-Z0-9]+$/)) return true;
  // Admin shell renders its own guard; backend verifies JWT role.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  return false;
}

function withNoindex(
  res: NextResponse,
  host: string | null
): NextResponse {
  // Waitlist host is indexable pre-launch (approved Jan 1 2027); every other
  // host stays noindex while gated.
  if (
    prelaunchEnabled(process.env) &&
    !isIndexableWaitlistRequest(host, process.env)
  ) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const env = process.env;

  // Preview unlock: /coming-soon?preview=<PREVIEW_PASSWORD> sets a cookie
  // (30 days) and sends the team member to the main site home.
  const previewParam = request.nextUrl.searchParams.get("preview");
  if (previewParam && previewPasswordMatches(previewParam, env)) {
    const res = NextResponse.redirect(new URL("/home", request.url));
    res.cookies.set(PREVIEW_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return withNoindex(res, request.headers.get("host"));
  }

  const decision = prelaunchDecision({
    host: request.headers.get("host"),
    pathname,
    search,
    hasAccessToken: request.cookies.has("accessToken"),
    hasPreviewCookie: request.cookies.has(PREVIEW_COOKIE),
    env,
  });
  if (decision.action === "redirect-waitlist") {
    return withNoindex(NextResponse.redirect(decision.url), request.headers.get("host"));
  }
  if (decision.action === "rewrite-coming-soon") {
    const url = request.nextUrl.clone();
    url.pathname = "/coming-soon";
    return withNoindex(NextResponse.rewrite(url), request.headers.get("host"));
  }
  if (decision.action === "not-found") {
    // Rewrite to an unmatched path so Next renders the branded
    // app/not-found.tsx with a true 404 status. Passing the request
    // through would render real main-site pages (/login, /meals) on the
    // waitlist host, and redirecting would soft-404.
    const url = request.nextUrl.clone();
    url.pathname = "/__foodgenie-not-found";
    url.search = "";
    return withNoindex(NextResponse.rewrite(url), request.headers.get("host"));
  }

  // Public assets serve directly; the auth guard must not bounce the
  // logo / OG image home.
  if (isStaticAssetPath(pathname)) {
    return withNoindex(NextResponse.next(), request.headers.get("host"));
  }

  // Unknown paths 404 with the branded page in every mode (pre-launch
  // bypass holders and after launch, signed in or out) instead of being
  // bounced home by the auth guard below.
  if (!isKnownRoute(pathname)) {
    return withNoindex(NextResponse.next(), request.headers.get("host"));
  }

  const isAuthenticated = request.cookies.has("accessToken");
  const isProtectedRoute = !isPublic(pathname);
  try {
    if ((pathname === "/login" || pathname === "/signup") && isAuthenticated) {
      return withNoindex(NextResponse.redirect(new URL("/meals", request.url)), request.headers.get("host"));
    }
    if ((isProtectedRoute || pathname === "/") && !isAuthenticated) {
      // During pre-launch the waitlist host already rewrote "/" above;
      // on the main host bypass holders land on /home as before.
      return withNoindex(NextResponse.redirect(new URL("/home", request.url)), request.headers.get("host"));
    }
  } catch {
    if (isProtectedRoute) {
      return withNoindex(NextResponse.redirect(new URL("/home", request.url)), request.headers.get("host"));
    }
  }
  return withNoindex(NextResponse.next(), request.headers.get("host"));
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|icons/|public|api|robots.txt|sitemap.xml|opengraph-image|twitter-image|manifest.webmanifest).*)",
};
