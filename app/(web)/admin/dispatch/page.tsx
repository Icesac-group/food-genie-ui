"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, CameraOff, CheckCircle2, MapPin, Phone, ScanLine } from "lucide-react";
import {
  DispatchResult, DispatchStage, advanceDispatchStage, customerLabel, errorMessage,
  extractDispatchCode, formatDateTime, parseAddress, statusLabel,
} from "@/lib/api/admin";
import {
  AdminCard, AdminPageHeader, StatusBadge,
} from "@/components/PageLayout/Admin/admin-ui";

const NOTIFICATION_CLASSES: Record<string, string> = {
  sent: "bg-green-100 text-green-800 border-green-200",
  delivered: "bg-green-100 text-green-800 border-green-200",
  skipped: "bg-amber-100 text-amber-800 border-amber-200",
  failed: "bg-red-100 text-red-700 border-red-200",
  error: "bg-red-100 text-red-700 border-red-200",
  pending: "bg-gray-100 text-gray-700 border-gray-200",
  queued: "bg-gray-100 text-gray-700 border-gray-200",
};

export default function AdminDispatchPage() {
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<DispatchStage>("packed");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverVehicle, setDriverVehicle] = useState("");
  const [eta, setEta] = useState("");
  const [dispatchNotes, setDispatchNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DispatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSupported, setScanSupported] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Prefill from a scanned label URL (?code=...) and detect camera support.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("code");
    if (param) setCode(param.toUpperCase());
    setScanSupported("BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia);
    inputRef.current?.focus();
  }, []);

  const stopScanning = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stopScanning, [stopScanning]);

  const submit = useCallback(async (rawCode: string) => {
    const trimmed = extractDispatchCode(rawCode);
    if (!trimmed) {
      setError("Enter the order code from the label.");
      return;
    }
    if (stage === "dispatched" && (!driverName.trim() || !driverPhone.trim())) {
      setError("Add the driver name and phone before dispatching.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const res = await advanceDispatchStage(trimmed, stage, {
        driverName,
        driverPhone,
        driverVehicle,
        eta: eta ? new Date(eta).toISOString() : undefined,
        notes: dispatchNotes,
      });
      setResult(res);
      if (stage === "packed") setStage("picked_up");
      else if (stage === "picked_up") setStage("dispatched");
      else {
        setCode("");
        setStage("packed");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
      inputRef.current?.focus();
    }
  }, [stage, driverName, driverPhone, driverVehicle, eta, dispatchNotes]);

  const startScanning = async () => {
    setScanError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
      // Wait a tick for the <video> to mount.
      await new Promise((r) => setTimeout(r, 50));
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const Detector = (window as any).BarcodeDetector;
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0 && codes[0].rawValue) {
            const scanned = extractDispatchCode(codes[0].rawValue);
            stopScanning();
            setCode(scanned); // Fill only: admin confirms stage/details before updating.
            return;
          }
        } catch { /* frame not ready — keep scanning */ }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      stopScanning();
      setScanError("Couldn't access the camera. Check camera permission, or type the code instead.");
    }
  };

  const order = result?.order;
  const address = order ? parseAddress(order.deliveryAddress) : null;

  return (
    <div className="max-w-2xl">
      <AdminPageHeader
        title="Dispatch"
        description="Packed, then picked up, then dispatched with driver details, then delivered"
      />

      <AdminCard className="p-5 mb-5">
        <form
          onSubmit={(e) => { e.preventDefault(); submit(code); }}
          className="space-y-4"
        >
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Dispatch stage">
            {([
              ["packed", "1. Packed"],
              ["picked_up", "2. Picked up"],
              ["dispatched", "3. Dispatched"],
            ] as [DispatchStage, string][]).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStage(value)}
                aria-pressed={stage === value}
                className={`min-h-0 rounded-2xl border px-3 py-2.5 font-campton text-sm font-semibold cursor-pointer ${
                  stage === value
                    ? "bg-[#222021] text-white border-[#222021]"
                    : "bg-white text-[#222021] border-[#E8D9C8] hover:border-[#FF7C36]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="5503C342"
            aria-label="Order short code"
            autoComplete="off"
            autoCapitalize="characters"
            className="w-full font-mono font-bold tracking-[0.2em] text-2xl text-center uppercase bg-white border-2 border-[#E8D9C8] rounded-2xl px-4 py-3 text-[#222021] placeholder:text-[#D8C7B4] focus:outline-none focus:border-[#FF7C36] focus:ring-2 focus:ring-[#FF7C36]/20"
          />
          {stage === "dispatched" && (
            <fieldset className="rounded-2xl border border-[#F0E2D4] bg-[#FFF9F0] p-4 space-y-3">
              <legend className="font-campton text-sm font-semibold text-[#222021] px-1">
                Dispatch details
              </legend>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="font-campton text-sm text-[#222021]">
                  Driver name *
                  <input value={driverName} onChange={(e) => setDriverName(e.target.value)} required placeholder="Driver name" className="mt-1 w-full rounded-xl border border-[#E8D9C8] bg-white px-3 py-2.5 focus:outline-none focus:border-[#FF7C36]" />
                </label>
                <label className="font-campton text-sm text-[#222021]">
                  Driver phone *
                  <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} required type="tel" placeholder="416-555-0100" className="mt-1 w-full rounded-xl border border-[#E8D9C8] bg-white px-3 py-2.5 focus:outline-none focus:border-[#FF7C36]" />
                </label>
                <label className="font-campton text-sm text-[#222021]">
                  Vehicle
                  <input value={driverVehicle} onChange={(e) => setDriverVehicle(e.target.value)} placeholder="Grey Corolla, plate" className="mt-1 w-full rounded-xl border border-[#E8D9C8] bg-white px-3 py-2.5 focus:outline-none focus:border-[#FF7C36]" />
                </label>
                <label className="font-campton text-sm text-[#222021]">
                  ETA
                  <input value={eta} onChange={(e) => setEta(e.target.value)} type="datetime-local" className="mt-1 w-full rounded-xl border border-[#E8D9C8] bg-white px-3 py-2.5 focus:outline-none focus:border-[#FF7C36]" />
                </label>
              </div>
              <label className="block font-campton text-sm text-[#222021]">
                Notes
                <textarea value={dispatchNotes} onChange={(e) => setDispatchNotes(e.target.value)} rows={2} placeholder="Call on arrival, buzzer, gate code" className="mt-1 w-full rounded-xl border border-[#E8D9C8] bg-white px-3 py-2.5 focus:outline-none focus:border-[#FF7C36]" />
              </label>
            </fieldset>
          )}
          <button
            type="submit"
            disabled={submitting || !code.trim() || (stage === "dispatched" && (!driverName.trim() || !driverPhone.trim()))}
            className="min-h-0 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton text-base font-semibold px-7 py-3 cursor-pointer disabled:opacity-50"
          >
            <ScanLine className="w-5 h-5" />
            {submitting ? "Updating…" : stage === "packed" ? "Mark packed" : stage === "picked_up" ? "Mark picked up" : "Dispatch with these details"}
          </button>
        </form>

        <div className="mt-4">
          {scanning ? (
            <div>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full max-h-80 object-cover rounded-2xl bg-black"
              />
              <button
                onClick={stopScanning}
                className="min-h-0 mt-3 inline-flex items-center gap-2 rounded-full border border-[#E8D9C8] bg-white text-[#222021] font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer"
              >
                <CameraOff className="w-4 h-4" /> Stop camera
              </button>
              <p className="font-campton text-xs text-[#868686] mt-2">
                Point the camera at the label QR code…
              </p>
            </div>
          ) : scanSupported ? (
            <button
              onClick={startScanning}
              className="min-h-0 inline-flex items-center gap-2 rounded-full border border-[#FFD4B3] bg-[#FFF1E4] text-[#C24E12] font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" /> Scan QR with camera
            </button>
          ) : scanSupported === false ? (
            <p className="font-campton text-xs text-[#868686]">
              Camera QR scanning isn&apos;t supported in this browser — type the code from the label instead.
            </p>
          ) : null}
          {scanError && (
            <p role="alert" className="font-campton text-sm text-red-700 mt-2">{scanError}</p>
          )}
        </div>
      </AdminCard>

      {error && (
        <p role="alert" className="font-campton text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5">
          {error}
        </p>
      )}

      {result && order && (
        <AdminCard className="p-5">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-8 h-8 text-green-500 shrink-0" />
            <div>
              <p className="font-recoleta text-[#222021] text-xl leading-tight">
                {statusLabel(order.status)} {order.shortCode}
              </p>
              <p className="font-campton text-xs text-[#868686]">
                {order.status === "packed" && order.packedAt
                  ? `Packed ${formatDateTime(order.packedAt)}. Next: picked up.`
                  : order.status === "picked_up" && order.pickedUpAt
                    ? `Picked up ${formatDateTime(order.pickedUpAt)}. Next: dispatch with driver details.`
                    : order.dispatchedAt || order.outForDeliveryAt
                      ? `Dispatched ${formatDateTime(order.dispatchedAt ?? order.outForDeliveryAt)}`
                      : `Marked ${statusLabel(order.status).toLowerCase()}`}
              </p>
            </div>
            <span className="ml-auto"><StatusBadge status={order.status} /></span>
          </div>

          <div className="font-campton text-sm space-y-2">
            <p className="font-semibold text-base text-[#222021]">{customerLabel(order.customer)}</p>
            {order.customer.phone && (
              <p>
                <a href={`tel:${order.customer.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-[#222021] hover:text-[#FF7C36]">
                  <Phone className="w-4 h-4 text-[#FF7C36]" /> {order.customer.phone}
                </a>
              </p>
            )}
            {address && address.lines.length > 0 && (
              <p className="flex items-start gap-1.5 font-medium text-[#222021]">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#FF7C36]" />
                <span>
                  {address.lines.map((line, i) => (
                    <span key={i} className="block">{line}</span>
                  ))}
                </span>
              </p>
            )}
            <p className="text-[#868686]">
              Driver:{" "}
              <span className="text-[#222021] font-medium">
                {order.driver?.name
                  ? `${order.driver.name}${order.driver.phone ? ` · ${order.driver.phone}` : ""}${order.driver.vehicle ? ` · ${order.driver.vehicle}` : ""}`
                  : "Not assigned yet"}
              </span>
            </p>
            {order.dispatchEta && (
              <p className="text-[#868686]">ETA: <span className="text-[#222021] font-medium">{formatDateTime(order.dispatchEta)}</span></p>
            )}
            {order.dispatchNotes && (
              <p className="text-[#868686]">Dispatch notes: <span className="text-[#222021] font-medium">{order.dispatchNotes}</span></p>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-[#F0E2D4]">
            <p className="font-campton text-xs font-semibold uppercase tracking-wide text-[#868686] mb-2">
              Customer notification
            </p>
            {result.notifications.length === 0 ? (
              <p className="font-campton text-sm text-[#868686]">
                No notification status was returned for this dispatch.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {result.notifications.map((n, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 font-campton text-sm">
                    <span className="capitalize text-[#222021] font-medium">{n.channel}</span>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                      NOTIFICATION_CLASSES[n.status.toLowerCase()] ?? "bg-gray-100 text-gray-700 border-gray-200"
                    }`}>
                      {n.status}
                    </span>
                    {n.to && <span className="text-[#868686] text-xs">{n.to}</span>}
                    {n.detail && <span className="text-[#868686] text-xs">{n.detail}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex gap-3 mt-5">
            <Link
              href={`/admin/orders/${order._id}`}
              className="font-campton text-sm text-[#FF7C36] font-semibold hover:underline"
            >
              View order →
            </Link>
            <button
              onClick={() => { setResult(null); inputRef.current?.focus(); }}
              className="min-h-0 p-0 font-campton text-sm text-[#868686] font-semibold hover:text-[#222021] cursor-pointer"
            >
              Update another order
            </button>
          </div>
        </AdminCard>
      )}
    </div>
  );
}
