"use client";
import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GA_MEASUREMENT_ID,
  readAnalyticsConsent,
  storeAnalyticsConsent,
  trackPageView,
  type AnalyticsConsent,
} from "@/lib/analytics";

/**
 * GA4 with consent-first loading (PIPEDA-friendly):
 * - No GA script, no cookies, until the visitor taps Accept.
 * - Decline is remembered and never re-asked on this device.
 * - Ads personalisation / Google signals stay off; IP anonymisation on.
 * - Renders nothing at all until NEXT_PUBLIC_GA_MEASUREMENT_ID is set,
 *   so pre-account deploys show no banner for a tracker that isn't live.
 * Vercel Web Analytics + Speed Insights (cookieless) live in app/layout.
 */
export default function Analytics() {
  const [consent, setConsent] = useState<AnalyticsConsent>(null);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  const firstPath = useRef<string | null>(null);

  useEffect(() => {
    setConsent(readAnalyticsConsent());
    setReady(true);
  }, []);

  useEffect(() => {
    if (consent !== "granted" || !pathname) return;
    if (firstPath.current === null) {
      firstPath.current = pathname; // initial page_view comes from config
      return;
    }
    if (firstPath.current !== pathname) {
      firstPath.current = pathname;
      trackPageView(pathname);
    }
  }, [consent, pathname]);

  if (!GA_MEASUREMENT_ID || !ready) return null;

  const choose = (v: "granted" | "denied") => {
    storeAnalyticsConsent(v);
    setConsent(v);
  };

  return (
    <>
      {consent === "granted" && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}',{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false});`}
          </Script>
        </>
      )}
      {consent === null && (
        <div
          role="region"
          aria-label="Analytics consent"
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-50 rounded-2xl bg-[#222021] text-white p-4 shadow-xl"
        >
          <p className="font-campton text-sm leading-relaxed">
            FoodGenie said eat properly, and count visits properly too. We
            use Google Analytics to see which pages and posts bring people
            here. No ads tracking.{" "}
            <Link href="/privacy" className="underline text-[#FFB27A]">
              Privacy
            </Link>
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => choose("granted")}
              className="rounded-lg bg-[#FF7C36] hover:bg-[#FF6B1F] px-4 py-2 font-campton text-sm font-medium cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => choose("denied")}
              className="rounded-lg border border-white/40 px-4 py-2 font-campton text-sm cursor-pointer"
            >
              No thanks
            </button>
          </div>
        </div>
      )}
    </>
  );
}
