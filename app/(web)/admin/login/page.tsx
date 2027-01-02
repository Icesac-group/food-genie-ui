"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { adminLogin } from "@/lib/api/first-chop";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await adminLogin(password);
      router.push("/admin/waitlist");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-5 py-16">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-[#F0E2D4] bg-white p-8 shadow-sm">
        <p className="font-calligraffitti text-lg leading-none text-[#FF7C36]">FoodGenie</p>
        <h1 className="mt-2 font-recoleta text-2xl text-[#222021]">Admin login</h1>
        <p className="mt-2 font-campton text-sm text-[#868686]">
          Waitlist signups and First Chop reservations live here.
        </p>
        <label htmlFor="admin-password" className="mb-1 mt-6 block font-campton text-sm font-semibold text-[#222021]">
          Admin password
        </label>
        <input
          id="admin-password" type="password" autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-[#E8D9C8] bg-white px-4 py-3 font-campton text-sm text-[#222021] focus:border-[#FF7C36] focus:outline-none"
          placeholder="Your admin password"
        />
        {error && <p role="alert" className="mt-4 rounded-xl bg-[#FFF1E4] px-4 py-3 font-campton text-sm text-[#B34700]">{error}</p>}
        <button type="submit" disabled={busy || !password} className="mt-6 w-full rounded-full bg-[#FF7C36] px-6 py-3 font-campton text-sm font-semibold text-white hover:bg-[#FF6B1F] disabled:opacity-50">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
