/**
 * Square Web Payments SDK configuration from public env vars.
 * Values pasted into hosting dashboards often pick up surrounding
 * whitespace or quotes, which Square rejects with
 * "The Payment 'applicationId' option is not in the correct format."
 * Clean defensively, then validate the format before loading the SDK
 * so misconfiguration shows a clear message instead of Square's raw error.
 */

export interface SquareConfig {
  appId: string;
  locationId: string;
  isProd: boolean;
  /** True only when both IDs are present and plausibly formatted. */
  configured: boolean;
  /** Human-readable problems for console guidance (never contains values). */
  problems: string[];
}

export function cleanEnvValue(value: string | undefined): string {
  if (!value) return "";
  let v = value.trim();
  // Strip one layer of matching surrounding quotes, then trim again.
  if (v.length >= 2 && ((v[0] === '"' && v.endsWith('"')) || (v[0] === "'" && v.endsWith("'")))) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

// Sandbox application IDs look like: sandbox-sq0idb-<token>
// Production application IDs look like: sq0idp-<token>
const SANDBOX_APP_ID = /^sandbox-sq0idb-[A-Za-z0-9_-]+$/;
const PROD_APP_ID = /^sq0idp-[A-Za-z0-9_-]+$/;
// Location IDs are short alphanumeric tokens (e.g. LXXXXXXXXXXXXXXXXX).
const LOCATION_ID = /^[A-Za-z0-9_-]{6,}$/;

export function resolveSquareConfig(env: {
  NEXT_PUBLIC_SQUARE_APPLICATION_ID?: string;
  NEXT_PUBLIC_SQUARE_LOCATION_ID?: string;
  NEXT_PUBLIC_SQUARE_ENVIRONMENT?: string;
}): SquareConfig {
  const appId = cleanEnvValue(env.NEXT_PUBLIC_SQUARE_APPLICATION_ID);
  const locationId = cleanEnvValue(env.NEXT_PUBLIC_SQUARE_LOCATION_ID);
  const environment = cleanEnvValue(env.NEXT_PUBLIC_SQUARE_ENVIRONMENT).toLowerCase();
  const isProd = environment === "production";
  const problems: string[] = [];

  if (!appId) {
    problems.push("NEXT_PUBLIC_SQUARE_APPLICATION_ID is missing or empty.");
  } else if (isProd && SANDBOX_APP_ID.test(appId)) {
    problems.push(
      "NEXT_PUBLIC_SQUARE_APPLICATION_ID is a sandbox ID (sandbox-sq0idb-…) but NEXT_PUBLIC_SQUARE_ENVIRONMENT is production. Use matching credentials.",
    );
  } else if (!isProd && PROD_APP_ID.test(appId)) {
    problems.push(
      "NEXT_PUBLIC_SQUARE_APPLICATION_ID is a production ID (sq0idp-…) but NEXT_PUBLIC_SQUARE_ENVIRONMENT is sandbox. Use matching credentials.",
    );
  } else if (!SANDBOX_APP_ID.test(appId) && !PROD_APP_ID.test(appId)) {
    problems.push(
      "NEXT_PUBLIC_SQUARE_APPLICATION_ID is not in Square format (expected sandbox-sq0idb-… for sandbox or sq0idp-… for production). Check for copied whitespace, quotes, or the wrong credential (access token instead of application ID).",
    );
  }

  if (!locationId) {
    problems.push("NEXT_PUBLIC_SQUARE_LOCATION_ID is missing or empty.");
  } else if (!LOCATION_ID.test(locationId)) {
    problems.push("NEXT_PUBLIC_SQUARE_LOCATION_ID is not in Square format. Check for copied whitespace or quotes.");
  }

  return { appId, locationId, isProd, configured: problems.length === 0, problems };
}

export const squareConfig = resolveSquareConfig({
  NEXT_PUBLIC_SQUARE_APPLICATION_ID: process.env.NEXT_PUBLIC_SQUARE_APPLICATION_ID,
  NEXT_PUBLIC_SQUARE_LOCATION_ID: process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID,
  NEXT_PUBLIC_SQUARE_ENVIRONMENT: process.env.NEXT_PUBLIC_SQUARE_ENVIRONMENT,
});
