import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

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
];

const normalizePath = (path: string) => path.replace(/\/$/, "");

function isPublic(pathname: string): boolean {
  // Check exact matches
  if (publicRoutes.includes(pathname)) {
    return true;
  }

  // Check if it matches /meals/:id pattern (any alphanumeric ID including MongoDB ObjectIds)
  if (pathname.match(/^\/meals\/[a-zA-Z0-9]+$/)) {
    return true;
  }

  // Admin routes render their own guard (app/(web)/admin/layout.tsx): signed-out
  // or non-admin visitors get a blocked screen with a login link and no admin
  // data is fetched. The backend still verifies the JWT role on every admin
  // endpoint, so letting the shell render here exposes nothing.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return true;
  }

  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAuthenticated = request.cookies.has("accessToken");
  // const hasRefreshToken = request.cookies.has("refreshToken");
  // const isPublicRoute = publicRoutes.includes(pathname);
  const isPublicRoute = isPublic(pathname);

  // const isProtectedRoute = protectedRoutes.some((route) =>
  //   normalizePath(pathname).startsWith(normalizePath(route))
  // );
  const isProtectedRoute = !isPublicRoute;

  try {
    if ((pathname === "/login" || pathname === "/signup") && isAuthenticated) {
      return NextResponse.redirect(new URL("/meals", request.url));
    }
    if ((isProtectedRoute || pathname === "/") && !isAuthenticated) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
  } catch (error) {
    if (isProtectedRoute) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
  }
  return NextResponse.next();
}

// Configure which routes this middleware should run on
export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico|public|api|robots.txt|sitemap.xml|opengraph-image|twitter-image|manifest.webmanifest).*)",
};
