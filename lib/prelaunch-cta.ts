/**
 * Client-side CTA routing during pre-launch.
 * Mirror of the server PRELAUNCH_MODE flag: set NEXT_PUBLIC_PRELAUNCH_MODE=true
 * alongside PRELAUNCH_MODE in Vercel (both, then redeploy). While on, public
 * visitors clicking Get Started / Build Your Week / Sign Up / Log In go to the
 * waitlist landing instead of /subscribe or /signup. Signed-in users keep the
 * normal target (bypass retained); middleware also gates /signup and /login
 * for public visitors as a backstop.
 */
function envString(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function publicPrelaunchEnabled(): boolean {
  return /^(1|true|yes|on)$/i.test(
    envString(process.env.NEXT_PUBLIC_PRELAUNCH_MODE).trim()
  );
}

export function waitlistHref(): string {
  const host = (envString(process.env.NEXT_PUBLIC_WAITLIST_HOST).trim() || "waitlist.foodgeniemeals.ca")
    .trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return `https://${host}/`;
}

export function prelaunchCtaHref(target: string, signedIn = false): string {
  if (publicPrelaunchEnabled() && !signedIn) return waitlistHref();
  return target;
}

/** Navigate to a CTA target, hard-navigating to the waitlist host if needed. */
export function goToCta(
  router: { push: (href: string) => void },
  target: string,
  signedIn = false
): void {
  const href = prelaunchCtaHref(target, signedIn);
  if (/^https?:\/\//.test(href) && typeof window !== "undefined") {
    window.location.assign(href);
    return;
  }
  router.push(href);
}
