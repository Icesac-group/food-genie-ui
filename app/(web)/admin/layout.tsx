"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ShoppingBag, Truck, ScanLine, Users, Repeat, UtensilsCrossed, CalendarDays, Settings, ShieldAlert, ChefHat, MailPlus,
} from "lucide-react";
import { getAuthState, AuthState } from "@/lib/auth-state";

const NAV = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "Delivery", href: "/admin/delivery", icon: Truck },
  { label: "Dispatch", href: "/admin/dispatch", icon: ScanLine },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: Repeat },
  { label: "Prep", href: "/admin/prep", icon: ChefHat },
  { label: "Meals", href: "/admin/meals", icon: UtensilsCrossed },
  { label: "Weekly Menu", href: "/admin/weekly-menu", icon: CalendarDays },
  { label: "Waitlist", href: "/admin/waitlist", icon: MailPlus },
  { label: "First Chop", href: "/admin/first-chop", icon: ChefHat },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Admin-only shell. The guard is client-side UI only (the backend verifies the
 * JWT role on every admin endpoint); non-admins see a blocked screen and no
 * admin page mounts, so no admin data is fetched.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  // undefined = still checking (first client render), null = signed out.
  const [auth, setAuth] = useState<AuthState | null | undefined>(undefined);

  useEffect(() => {
    setAuth(getAuthState());
  }, [pathname]);

  // Login page renders without the admin shell/guard.
  if (pathname === "/admin/login") return <>{children}</>;

  if (auth === undefined) {
    return (
      <div className="min-h-[60vh] bg-[#FFF9F0] flex items-center justify-center">
        <p className="font-campton text-[#868686] text-sm">Checking access…</p>
      </div>
    );
  }

  if (!auth || auth.role !== "admin") {
    return (
      <div className="min-h-[60vh] bg-[#FFF9F0] flex items-center justify-center px-5 py-16">
        <div className="bg-white border border-[#F0E2D4] rounded-2xl shadow-sm max-w-md w-full p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-[#FF7C36] mx-auto mb-4" />
          <p className="font-calligraffitti text-[#FF7C36] text-lg leading-none mb-1">Admin</p>
          <h1 className="font-recoleta text-[#222021] text-2xl mb-2">Admins only</h1>
          <p className="font-campton text-[#868686] text-sm mb-6">
            {auth
              ? `You're signed in as ${auth.email}, which doesn't have admin access. Sign in with an admin account to continue.`
              : "You need to sign in with an admin account to view this area."}
          </p>
          <Link
            href="/admin/login"
            className="inline-block rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm px-6 py-2.5"
          >
            Go to admin login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FFF9F0] min-h-[70vh]">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10 py-6 lg:py-10 lg:flex lg:gap-8">
        {/* Sidebar (desktop) / top nav (mobile) */}
        <aside className="lg:w-56 lg:shrink-0 mb-6 lg:mb-0">
          <div className="lg:sticky lg:top-24 bg-white border border-[#F0E2D4] rounded-2xl shadow-sm p-3 lg:p-4">
            <div className="hidden lg:block px-2 pb-3">
              <p className="font-calligraffitti text-[#FF7C36] text-xl leading-none">FoodGenie</p>
              <p className="font-recoleta text-[#222021] text-lg">Admin</p>
              <p className="font-campton text-[#868686] text-xs truncate" title={auth.email}>
                {auth.email}
              </p>
            </div>
            <nav aria-label="Admin" className="flex lg:flex-col gap-1 overflow-x-auto">
              {NAV.map(({ label, href, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 font-campton text-sm transition-colors ${
                      active
                        ? "bg-[#FF7C36] text-white font-semibold"
                        : "text-[#222021] hover:bg-[#FFF1E4]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
