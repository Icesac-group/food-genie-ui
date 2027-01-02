"use client";
import React from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import {
  PAYMENT_BADGE_CLASSES,
  STATUS_BADGE_CLASSES,
  statusLabel,
} from "@/lib/api/admin";

// Shared building blocks for the admin pages. Brand: orange #FF7C36 on cream
// #FFF9F0, Recoleta headings, Campton body, Calligraffitti accents.

export function AdminPageHeader({
  accent = "Admin",
  title,
  description,
  children,
}: {
  accent?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="font-calligraffitti text-[#FF7C36] text-lg leading-none mb-1">{accent}</p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl">{title}</h1>
        {description && (
          <p className="font-campton text-[#868686] text-sm mt-1">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}

export function AdminCard({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-[#F0E2D4] rounded-2xl shadow-sm ${className}`}>
      {title && (
        <h2 className="font-recoleta text-[#222021] text-lg px-5 pt-5 pb-3">{title}</h2>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  const key = (status ?? "").toLowerCase();
  const classes = STATUS_BADGE_CLASSES[key] ?? "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-campton text-xs font-medium ${classes}`}>
      {statusLabel(status)}
    </span>
  );
}

export function PaymentBadge({ status }: { status?: string | null }) {
  if (!status) return <span className="font-campton text-sm text-[#868686]">—</span>;
  const key = status.toLowerCase();
  const classes = PAYMENT_BADGE_CLASSES[key] ?? "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-campton text-xs font-medium ${classes}`}>
      {statusLabel(status)}
    </span>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 font-campton text-[#868686] text-sm" role="status">
      <Loader2 className="w-5 h-5 animate-spin text-[#FF7C36]" />
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 px-6 text-center" role="alert">
      <AlertTriangle className="w-8 h-8 text-[#FF7C36]" />
      <p className="font-campton text-[#222021] text-sm max-w-md">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="min-h-0 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-sm px-5 py-2 cursor-pointer"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 px-6 text-center">
      <Inbox className="w-8 h-8 text-[#D8C7B4]" />
      <p className="font-campton text-[#868686] text-sm max-w-md">{message}</p>
    </div>
  );
}

export const adminTableClass = "w-full text-left font-campton text-sm";
export const adminThClass =
  "px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#868686] border-b border-[#F0E2D4] whitespace-nowrap";
export const adminTdClass = "px-4 py-3 text-[#222021] border-b border-[#F7EDE1] align-middle";
export const adminInputClass =
  "font-campton text-sm bg-white border border-[#E8D9C8] rounded-xl px-3 py-2 text-[#222021] placeholder:text-[#B8AFA6] focus:outline-none focus:border-[#FF7C36] focus:ring-2 focus:ring-[#FF7C36]/20";
