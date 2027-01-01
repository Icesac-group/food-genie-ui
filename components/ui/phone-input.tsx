"use client";
import React from "react";
import { cn } from "@/lib/utils";
interface PhoneInputProps { value: string; onChange: (value: string) => void; className?: string; error?: boolean; }
function nationalDigits(value: string): string { return value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").slice(0, 10); }
/** Canada-only phone input (issue #10): fixed +1, no country selector. Value is the 10-digit national number. */
export function PhoneInput({ value, onChange, className, error }: PhoneInputProps) {
  const digits = nationalDigits(value);
  const formatted = [digits.slice(0,3), digits.slice(3,6), digits.slice(6,10)].filter(Boolean).join(" ");
  return (
    <div className={cn("relative", className)}>
      <div className={cn("flex items-center h-11 border rounded-md bg-white transition-colors overflow-hidden", error ? "border-red-500" : "border-[#E0E0E0]")}>
        <span className="flex items-center gap-2 px-3 py-2 border-r border-[#E0E0E0] bg-[#F5F5F5] h-full" aria-label="Canada country code">
          <span className="text-lg">🇨🇦</span>
          <span className="font-campton text-sm text-[#222021] font-medium">+1</span>
        </span>
        <input type="tel" inputMode="tel" autoComplete="tel-national" aria-label="Canadian phone number" value={formatted}
          onChange={(e) => onChange(nationalDigits(e.target.value))} placeholder="416 555 0123"
          className="flex-1 h-full px-4 font-campton text-sm text-[#222021] placeholder:text-[#C4C4C4] bg-transparent border-0 outline-none focus:outline-none focus:ring-0" />
      </div>
    </div>
  );
}
export function isValidCanadianPhone(value: string): boolean { return /^[2-9]\d{2}[2-9]\d{6}$/.test(nationalDigits(value)); }
export function toCanadianE164(value: string): string { return `+1${nationalDigits(value)}`; }
