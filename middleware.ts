import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  PREVIEW_COOKIE,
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
  "/coming-soon",
];

function isPublic(pathname: string): boolean {
  if (publicRoutes.includes(pathname)) return true;
  if (pathname.match(/^\/meals\/[a-zA-Z0-9]+$/)) return true;
  // Admin shell renders its own guard; backend verifies JWT role.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  return false;
}

function withNoindex(res: NextResponse): NextResponse {
  if (prelaunchEnabled(process.env)) {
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
    return withNoindex(res);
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
    return withNoindex(NextResponse.redirect(decision.url));
  }
  if (decision.action === "rewrite-coming-soon") {
    const url = request.nextUrl.clone();
    url.pathname = "/coming-soon";
    return withNoindex(NextResponse.rewrite(url));
  }

  const isAuthenticated = request.cookies.has("accessToken");
  const isProtectedRoute = !isPublic(pathname);
  try {
    if ((pathname === "/login" || pathname === "/signup") && isAuthenticated) {
      return withNoindex(NextResponse.redirect(new URL("/meals", request.url)));
    }
    if ((isProtectedRoute || pathname === "/") && !isAuthenticated) {
      // During pre-launch the waitlist host already rewrote "/" above;
      // on the main host bypass holders land on /home as before.
      return withNoindex(NextResponse.redirect(new URL("/home", request.url)));
    }
  } catch {
    if (isProtectedRoute) {
      return withNoindex(NextResponse.redirect(new URL("/home", request.url)));
    }
  }
  return withNoindex(NextResponse.next());
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico|public|api).*)",
};
