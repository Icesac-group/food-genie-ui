"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import WaitlistForm from "@/components/PageLayout/Home/WaitlistForm";
import { trackWaitlistModalOpen } from "@/lib/analytics";

/**
 * Join-the-waitlist button + popup modal overlay (nedu, Jan 1 2027).
 * Every Join Waitlist button on the waitlist landing renders one of these,
 * so they all open the same overlay. The modal carries the form only —
 * the meal carousel lives on the main page, not in the popup.
 * Accessible: role=dialog, aria-modal, Escape and backdrop close, focus
 * moves into the dialog, Tab is trapped inside, focus returns to the
 * button that opened it, body scroll locks while open.
 */
export default function WaitlistModalButton({
  placement = "waitlist-landing",
  className = "inline-block rounded-lg bg-[#FF7C36] px-8 py-4 font-campton font-medium text-white transition-colors hover:bg-[#FF6B1F] cursor-pointer",
  children = "Join the waitlist",
}: {
  placement?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [open]);

  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const list = Array.from(focusables).filter(
      (el) => !el.hasAttribute("disabled") && el.offsetParent !== null
    );
    if (list.length === 0) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => { trackWaitlistModalOpen(placement); setOpen(true); }}
        aria-haspopup="dialog"
        className={className}
      >
        {children}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`waitlist-modal-title-${titleId}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={trapTab}
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-calligraffitti text-lg leading-none text-[#FF7C36]">
                  Launching this spring
                </p>
                <h2
                  id={`waitlist-modal-title-${titleId}`}
                  className="mt-2 font-recoleta text-2xl text-[#222021]"
                >
                  Join the waitlist
                </h2>
                <p className="mb-5 mt-1 font-campton text-sm text-[#5C554E]">
                  Tell us how many meals a week you would want — it helps us
                  plan the first menu.
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close waitlist form"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FFF1E4] text-[#222021] transition-colors hover:bg-[#FFE3CC]"
                style={{ minHeight: 0 }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <WaitlistForm placement={placement} tone="light" />
          </div>
        </div>
      )}
    </>
  );
}
