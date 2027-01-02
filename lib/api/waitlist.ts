import { http, unwrap } from "./http";

// ── Waitlist API client ──────────────────────────────────────────────────────
// Public join: POST /waitlist { name?, email, source, consent: true }.
// The backend reports a repeat signup with `alreadyOnWaitlist: true` in the
// (possibly { success, data, message }-wrapped) payload; a 409 whose message
// says the email is already on the list is treated the same way, so the UI
// can show an "already on the list" state instead of an error.
//
// Admin list: GET /waitlist/admin (admin JWT attached by http()), following
// the /orders/admin/* and /meals/admin/* convention. If that route is absent
// (404) we fall back to GET /waitlist with the same admin token. Parsing is
// tolerant of bare arrays and wrapped/paginated payloads, like lib/api/admin.
//
// Import: POST /waitlist/admin/import { csv: "..." } (the backend also
// accepts a multipart `file` upload); on 404/405 we fall back to joining
// each row through POST /waitlist.

// Survey options mirrored from the original launch popup. The budget ranges
// are kept exactly as they were there (note the $120-$159 gap is deliberate
// until the team decides to add an option for it).
export const MEALS_PER_WEEK_OPTIONS = ["2-4", "5-7", "8-10"] as const;
export const WEEKLY_BUDGET_OPTIONS = ["$50-79", "$80-119", "$160-219"] as const;

export interface WaitlistEntry {
  _id: string;
  name?: string;
  email: string;
  mealsPerWeek?: string;
  weeklyBudget?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  consent?: boolean;
  createdAt?: string;
  raw: any;
}

export interface JoinWaitlistInput {
  name?: string;
  email: string;
  mealsPerWeek?: string;
  weeklyBudget?: string;
  source: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  consent: true;
}

export interface JoinWaitlistResult {
  alreadyOnWaitlist: boolean;
  entry: WaitlistEntry | null;
}

export interface WaitlistListResult {
  entries: WaitlistEntry[];
  /** Total from the backend when it reports one, else entries.length. */
  total: number;
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref"] as const;

/**
 * Build the `source` string sent with a signup: placement + page path, plus
 * any UTM/ref tracking params present in the URL. Example:
 * "hero:/home?utm_source=instagram&utm_medium=social&utm_campaign=spring"
 * Values are length-capped so a crafted link can't bloat the record.
 */
export function buildWaitlistSource(
  placement: string,
  pathname: string,
  search: string | URLSearchParams = ""
): string {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const tracking = new URLSearchParams();
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) tracking.set(key, value.slice(0, 80));
  }
  const page = (pathname || "/").slice(0, 80);
  const base = `${placement}:${page}`;
  const qs = tracking.toString();
  return (qs ? `${base}?${qs}` : base).slice(0, 300);
}

/** UTM tracking params from the page URL, for the utmSource/... fields. */
export function captureUtm(search: string | URLSearchParams = ""): {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
} {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const pick = (key: string) => params.get(key)?.trim().slice(0, 80) || undefined;
  const utm = {
    utmSource: pick("utm_source"),
    utmMedium: pick("utm_medium"),
    utmCampaign: pick("utm_campaign"),
  };
  return Object.fromEntries(Object.entries(utm).filter(([, v]) => v));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function pickString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function normalizeWaitlistEntry(raw: any): WaitlistEntry {
  return {
    _id: String(raw?._id ?? raw?.id ?? ""),
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : undefined,
    email: typeof raw?.email === "string" ? raw.email.trim().toLowerCase() : "",
    mealsPerWeek: pickString(raw?.mealsPerWeek ?? raw?.meals_per_week),
    weeklyBudget: pickString(raw?.weeklyBudget ?? raw?.weekly_budget),
    source: pickString(raw?.source),
    utmSource: pickString(raw?.utmSource ?? raw?.utm_source),
    utmMedium: pickString(raw?.utmMedium ?? raw?.utm_medium),
    utmCampaign: pickString(raw?.utmCampaign ?? raw?.utm_campaign),
    consent: typeof raw?.consent === "boolean" ? raw.consent : undefined,
    createdAt: raw?.createdAt ?? raw?.joinedAt ?? raw?.timestamp,
    raw,
  };
}

function asEntryArray(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of ["entries", "waitlist", "data", "items", "results"]) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

function alreadyFlag(data: any, message?: unknown): boolean {
  if (!data || typeof data !== "object") {
    return typeof message === "string" && /already/i.test(message);
  }
  if (data.alreadyOnWaitlist === true || data.already_on_waitlist === true) return true;
  if (typeof data.status === "string" && /already/i.test(data.status)) return true;
  const msg = data.message ?? message;
  return typeof msg === "string" && /already/i.test(msg) && /waitlist|list|signed up|registered/i.test(msg);
}

/** POST /waitlist — join (or re-join) the launch waitlist. */
export async function joinWaitlist(input: JoinWaitlistInput): Promise<JoinWaitlistResult> {
  const body: Record<string, unknown> = {
    email: input.email.trim().toLowerCase(),
    source: input.source,
    consent: true,
  };
  const name = input.name?.trim();
  if (name) body.name = name;
  if (input.mealsPerWeek) body.mealsPerWeek = input.mealsPerWeek;
  if (input.weeklyBudget) body.weeklyBudget = input.weeklyBudget;
  if (input.utmSource) body.utmSource = input.utmSource;
  if (input.utmMedium) body.utmMedium = input.utmMedium;
  if (input.utmCampaign) body.utmCampaign = input.utmCampaign;

  let payload: any;
  try {
    payload = await http("/waitlist", { method: "POST", body: JSON.stringify(body) });
  } catch (err) {
    // A duplicate reported as an error (e.g. 409 "already on the waitlist")
    // is an "already" state for the UI, not a failure.
    const message = err instanceof Error ? err.message : String(err ?? "");
    if (/already/i.test(message) && /waitlist|list|signed up|registered/i.test(message)) {
      return { alreadyOnWaitlist: true, entry: null };
    }
    throw err;
  }

  const data = unwrap(payload);
  const entryRaw = data?.entry ?? data?.waitlistEntry ?? (data?.email ? data : null);
  return {
    alreadyOnWaitlist: alreadyFlag(data, payload?.message),
    entry: entryRaw ? normalizeWaitlistEntry(entryRaw) : null,
  };
}

/** GET /waitlist/admin — full list for the admin page (search is client-side). */
export async function listWaitlist(): Promise<WaitlistListResult> {
  let payload: any;
  try {
    payload = await http("/waitlist/admin");
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (!/\(404\)|not found|cannot (get|post)/i.test(message)) throw err;
    payload = await http("/waitlist");
  }
  const data = unwrap(payload);
  const entries = asEntryArray(data)
    .map(normalizeWaitlistEntry)
    .filter((entry) => entry.email)
    .sort(
      (a, b) =>
        new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
    );
  const reportedTotal = Number(data?.total ?? data?.count ?? payload?.total ?? payload?.count);
  return {
    entries,
    total: Number.isFinite(reportedTotal) && reportedTotal >= entries.length
      ? reportedTotal
      : entries.length,
  };
}

/** Client-side search over name, email and source. */
export function filterWaitlist(entries: WaitlistEntry[], query: string): WaitlistEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  return entries.filter((entry) =>
    [
      entry.name ?? "", entry.email, entry.source ?? "",
      entry.mealsPerWeek ?? "", entry.weeklyBudget ?? "",
      entry.utmSource ?? "", entry.utmMedium ?? "", entry.utmCampaign ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(q)
  );
}

// ── CSV export ───────────────────────────────────────────────────────────────

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Neutralise spreadsheet formula injection from user-supplied fields.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV with a header row, ready to open in Google Sheets / Excel. */
export function waitlistToCsv(entries: WaitlistEntry[]): string {
  const header = [
    "name", "email", "meals_per_week", "weekly_budget", "source",
    "utm_source", "utm_medium", "utm_campaign", "consent", "joined_at",
  ];
  const rows = entries.map((entry) =>
    [
      csvCell(entry.name ?? ""),
      csvCell(entry.email),
      csvCell(entry.mealsPerWeek ?? ""),
      csvCell(entry.weeklyBudget ?? ""),
      csvCell(entry.source ?? ""),
      csvCell(entry.utmSource ?? ""),
      csvCell(entry.utmMedium ?? ""),
      csvCell(entry.utmCampaign ?? ""),
      csvCell(entry.consent === undefined ? "" : entry.consent ? "yes" : "no"),
      csvCell(entry.createdAt ?? ""),
    ].join(",")
  );
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}

// ── CSV import (e.g. a Google Sheets / Google Forms export) ─────────────────

export interface ParsedWaitlistCsv {
  rows: JoinWaitlistInput[];
  /** Rows skipped because the email was missing/invalid or a duplicate. */
  skipped: number;
}

/** Split CSV text into records, honouring quoted fields and CRLF. */
export function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      record.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      record.push(field); field = "";
      if (record.some((cell) => cell.trim() !== "")) records.push(record);
      record = [];
    } else field += ch;
  }
  record.push(field);
  if (record.some((cell) => cell.trim() !== "")) records.push(record);
  return records;
}

const EMAIL_HEADERS = ["email", "email address", "e-mail", "e-mail address"];
const NAME_HEADERS = ["name", "full name", "first name", "your name"];
const SOURCE_HEADERS = ["source", "how did you hear about us", "how did you hear", "referral"];
const MEALS_PER_WEEK_HEADERS = ["meals_per_week", "mealsperweek", "meals per week", "how many meals per week"];
const WEEKLY_BUDGET_HEADERS = ["weekly_budget", "weeklybudget", "weekly budget", "budget per week"];
const UTM_SOURCE_HEADERS = ["utm_source", "utmsource"];
const UTM_MEDIUM_HEADERS = ["utm_medium", "utmmedium"];
const UTM_CAMPAIGN_HEADERS = ["utm_campaign", "utmcampaign"];

/** Normalise a survey cell to one of the popup options, or drop it. */
function matchOption(value: string, options: readonly string[]): string | undefined {
  const cleaned = value.trim().replace(/\s+/g, "").replace(/–|—/g, "-");
  return options.find(
    (option) => option.replace(/\s+/g, "").toLowerCase() === cleaned.toLowerCase()
  );
}

/**
 * Parse a waitlist CSV (Google Sheets: File → Download → CSV). A header row
 * with an email column is required; name/source columns are picked up when
 * present. Rows without a valid email, and duplicates within the file, are
 * skipped and counted. Consent is NOT read from the file: the admin confirms
 * in the UI that everyone listed consented, and rows are sent consent: true.
 */
export function parseWaitlistCsv(text: string): ParsedWaitlistCsv {
  const records = parseCsv(text);
  if (records.length === 0) return { rows: [], skipped: 0 };

  const headers = records[0].map((h) => h.trim().toLowerCase());
  const emailIdx = headers.findIndex((h) => EMAIL_HEADERS.includes(h));
  if (emailIdx === -1) {
    throw new Error(
      'No email column found. Export the sheet as CSV with a header row that includes an "email" column.'
    );
  }
  const nameIdx = headers.findIndex((h) => NAME_HEADERS.includes(h));
  const sourceIdx = headers.findIndex((h) => SOURCE_HEADERS.includes(h));
  const mealsIdx = headers.findIndex((h) => MEALS_PER_WEEK_HEADERS.includes(h));
  const budgetIdx = headers.findIndex((h) => WEEKLY_BUDGET_HEADERS.includes(h));
  const utmSourceIdx = headers.findIndex((h) => UTM_SOURCE_HEADERS.includes(h));
  const utmMediumIdx = headers.findIndex((h) => UTM_MEDIUM_HEADERS.includes(h));
  const utmCampaignIdx = headers.findIndex((h) => UTM_CAMPAIGN_HEADERS.includes(h));
  const cell = (record: string[], idx: number) =>
    idx >= 0 ? (record[idx] ?? "").trim() : "";

  const rows: ParsedWaitlistCsv["rows"] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const record of records.slice(1)) {
    const email = (record[emailIdx] ?? "").trim().toLowerCase();
    if (!isValidEmail(email) || seen.has(email)) { skipped++; continue; }
    seen.add(email);
    const name = cell(record, nameIdx);
    const sheetSource = cell(record, sourceIdx);
    const mealsPerWeek = matchOption(cell(record, mealsIdx), MEALS_PER_WEEK_OPTIONS);
    const weeklyBudget = matchOption(cell(record, budgetIdx), WEEKLY_BUDGET_OPTIONS);
    const utmSource = cell(record, utmSourceIdx).slice(0, 80);
    const utmMedium = cell(record, utmMediumIdx).slice(0, 80);
    const utmCampaign = cell(record, utmCampaignIdx).slice(0, 80);
    rows.push({
      ...(name ? { name } : {}),
      email,
      ...(mealsPerWeek ? { mealsPerWeek } : {}),
      ...(weeklyBudget ? { weeklyBudget } : {}),
      source: sheetSource ? `import:${sheetSource}`.slice(0, 300) : "import:google-sheets-csv",
      ...(utmSource ? { utmSource } : {}),
      ...(utmMedium ? { utmMedium } : {}),
      ...(utmCampaign ? { utmCampaign } : {}),
      consent: true,
    });
  }
  return { rows, skipped };
}

export interface ImportWaitlistResult {
  imported: number;
  alreadyOnWaitlist: number;
  failed: number;
}

function importCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Serialize parsed rows back to CSV for the backend import endpoint, which
 * accepts { csv: "..." } JSON or a multipart file, not an entries array.
 * Headers match what the backend importer maps (and Export CSV produces).
 */
export function waitlistRowsToImportCsv(rows: ParsedWaitlistCsv["rows"]): string {
  const header = [
    "name", "email", "meals_per_week", "weekly_budget", "source",
    "utm_source", "utm_medium", "utm_campaign", "consent",
  ];
  const lines = rows.map((row) =>
    [
      importCsvCell(row.name ?? ""),
      importCsvCell(row.email),
      importCsvCell(row.mealsPerWeek ?? ""),
      importCsvCell(row.weeklyBudget ?? ""),
      importCsvCell(row.source),
      importCsvCell(row.utmSource ?? ""),
      importCsvCell(row.utmMedium ?? ""),
      importCsvCell(row.utmCampaign ?? ""),
      row.consent ? "yes" : "no",
    ].join(",")
  );
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}

/**
 * Import parsed rows. Prefers the bulk admin endpoint; falls back to joining
 * each row via POST /waitlist when the backend has no import route yet.
 */
export async function importWaitlist(
  rows: ParsedWaitlistCsv["rows"]
): Promise<ImportWaitlistResult> {
  if (rows.length === 0) return { imported: 0, alreadyOnWaitlist: 0, failed: 0 };

  try {
    const data = unwrap(
      await http("/waitlist/admin/import", {
        method: "POST",
        body: JSON.stringify({ csv: waitlistRowsToImportCsv(rows) }),
      })
    );
    const imported = Number(data?.imported ?? data?.created ?? data?.added);
    // Backend report: duplicates = already on the list (or repeated in the
    // file), skipped = invalid email / no consent / could not save.
    const already = Number(data?.alreadyOnWaitlist ?? data?.duplicates ?? 0);
    const failed = Number(data?.failed ?? data?.skipped ?? data?.errors?.length);
    if (Number.isFinite(imported)) {
      return {
        imported,
        alreadyOnWaitlist: Number.isFinite(already) ? already : 0,
        failed: Number.isFinite(failed) ? failed : Math.max(0, rows.length - imported - (Number.isFinite(already) ? already : 0)),
      };
    }
    // Endpoint answered without counts: report the batch as imported.
    return { imported: rows.length, alreadyOnWaitlist: 0, failed: 0 };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (!/\(404\)|\(405\)|not found|method not allowed|cannot (get|post)/i.test(message)) throw err;
  }

  let imported = 0, alreadyOnWaitlist = 0, failed = 0;
  for (const row of rows) {
    try {
      const result = await joinWaitlist(row);
      if (result.alreadyOnWaitlist) alreadyOnWaitlist++;
      else imported++;
    } catch {
      failed++;
    }
  }
  return { imported, alreadyOnWaitlist, failed };
}
