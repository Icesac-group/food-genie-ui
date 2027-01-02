"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { AdminUser, errorMessage, formatDate, listAdminUsers } from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState, adminInputClass,
  adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

export default function AdminCustomersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await listAdminUsers(debouncedSearch || undefined));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return users
      .filter((u) => !q || [u.name, u.email, u.phone].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [users, debouncedSearch]);

  return (
    <div>
      <AdminPageHeader title="Customers" description="Everyone with a FoodGenie account" />

      <AdminCard className="p-4 mb-5">
        <label className="relative block max-w-md">
          <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or phone…"
            aria-label="Search customers"
            className={`${adminInputClass} w-full pl-9`}
          />
        </label>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        {loading ? (
          <LoadingState label="Loading customers…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState message={debouncedSearch ? "No customers match that search." : "No customers yet."} />
        ) : (
          <>
            <p className="font-campton text-xs text-[#868686] px-5 pt-4">
              {visible.length} customer{visible.length === 1 ? "" : "s"}
            </p>
            <div className="overflow-x-auto">
              <table className={adminTableClass}>
                <thead>
                  <tr>
                    <th className={adminThClass}>Name</th>
                    <th className={adminThClass}>Email</th>
                    <th className={adminThClass}>Phone</th>
                    <th className={adminThClass}>Role</th>
                    <th className={adminThClass}>Joined</th>
                    <th className={adminThClass}>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((user) => (
                    <tr
                      key={user._id}
                      onClick={() => router.push(`/admin/customers/${user._id}`)}
                      className="hover:bg-[#FFF9F0] cursor-pointer"
                    >
                      <td className={adminTdClass}>
                        <Link
                          href={`/admin/customers/${user._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium hover:text-[#FF7C36] hover:underline"
                        >
                          {user.name || "—"}
                        </Link>
                      </td>
                      <td className={adminTdClass}>{user.email || "—"}</td>
                      <td className={`${adminTdClass} whitespace-nowrap`}>{user.phone || "—"}</td>
                      <td className={adminTdClass}>
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          user.role === "admin"
                            ? "bg-[#FFE8D9] text-[#C24E12] border-[#FFD4B3]"
                            : "bg-gray-100 text-gray-700 border-gray-200"
                        }`}>
                          {user.role || "customer"}
                        </span>
                      </td>
                      <td className={`${adminTdClass} whitespace-nowrap`}>{formatDate(user.createdAt)}</td>
                      <td className={adminTdClass}>
                        {user.isActive === undefined ? (
                          "—"
                        ) : (
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${user.isActive ? "text-green-700" : "text-red-600"}`}>
                            <span className={`w-2 h-2 rounded-full ${user.isActive ? "bg-green-500" : "bg-red-400"}`} />
                            {user.isActive ? "Active" : "Inactive"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminCard>
    </div>
  );
}
