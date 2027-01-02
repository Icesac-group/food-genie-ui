"use client";
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AdminOrder, customerLabel, parseAddress } from "@/lib/api/admin";

/** Dispatch URL a scanned label opens (prefills the code); falls back to the bare code. */
export function dispatchUrl(code: string): string {
  if (typeof window === "undefined") return code;
  return `${window.location.origin}/admin/dispatch?code=${encodeURIComponent(code)}`;
}

export function OrderQr({ code, size = 128 }: { code: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(dispatchUrl(code), { width: size * 2, margin: 1 })
      .then((url) => { if (!cancelled) setSrc(url); })
      .catch(() => { if (!cancelled) setSrc(null); });
    return () => { cancelled = true; };
  }, [code, size]);

  if (!src) {
    return (
      <div
        aria-label={`QR code for order ${code}`}
        className="bg-[#F7EDE1] rounded-lg shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`QR code for order ${code}`}
      width={size}
      height={size}
      className="rounded-lg shrink-0"
    />
  );
}

/** Printable bag/box label: QR, big short code, customer, address, phone, items. */
export function OrderLabel({ order }: { order: AdminOrder }) {
  const address = parseAddress(order.deliveryAddress);
  return (
    <div className="border-2 border-[#222021] rounded-xl bg-white p-4 w-[340px] max-w-full overflow-hidden">
      <div className="flex items-start gap-4">
        <OrderQr code={order.shortCode} size={110} />
        <div className="min-w-0">
          <p className="font-calligraffitti text-[#FF7C36] text-base leading-none">FoodGenie</p>
          <p className="font-mono font-bold text-[#222021] text-[26px] tracking-wide leading-tight whitespace-nowrap">
            {order.shortCode}
          </p>
          <p className="font-campton font-semibold text-[#222021]">{customerLabel(order.customer)}</p>
          {order.customer.phone && (
            <p className="font-campton text-sm text-[#222021]">{order.customer.phone}</p>
          )}
        </div>
      </div>
      {address.lines.length > 0 && (
        <p className="font-campton text-sm font-medium text-[#222021] mt-3">
          {address.lines.map((line, i) => (
            <span key={i} className="block">{line}</span>
          ))}
        </p>
      )}
      {order.items.length > 0 && (
        <p className="font-campton text-sm text-[#444] mt-2 border-t border-dashed border-[#CCCCCC] pt-2">
          {order.items.map((i) => `${i.quantity}× ${i.mealName}`).join(", ")}
        </p>
      )}
      {order.driver?.name && (
        <p className="font-campton text-xs text-[#868686] mt-1">
          Driver: {order.driver.name}{order.driver.phone ? ` · ${order.driver.phone}` : ""}
        </p>
      )}
    </div>
  );
}
