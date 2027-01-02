"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Search, Upload } from "lucide-react";
import { errorMessage, formatDateTime } from "@/lib/api/admin";
import { countBySource } from "@/lib/api/first-chop";
import {
  filterWaitlist, importWaitlist, listWaitlist, parseWaitlistCsv, waitlistToCsv,
  ImportWaitlistResult, ParsedWaitlistCsv, WaitlistEntry,
} from "@/lib/api/waitlist";
import {
  AdminCard, AdminPageHeader, EmptyState, ErrorState, LoadingState,
  adminInputClass, adminTableClass, adminTdClass, adminThClass,
} from "@/components/PageLayout/Admin/admin-ui";

function downloadCsv(entries: WaitlistEntry[]) {
  const blob = new Blob([waitlistToCsv(entries)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `foodgenie-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminWaitlistPage() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [parsed, setParsed] = useState<ParsedWaitlistCsv | null>(null);
  const [fileName, setFileName] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportWaitlistResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listWaitlist();
      setEntries(result.entries);
      setTotal(result.total);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => filterWaitlist(entries, query), [entries, query]);
  const bySource = useMemo(() => countBySource(entries), [entries]);

  async function handleFile(file: File | undefined) {
    setImportResult(null);
    setImportError(null);
    setParsed(null);
    setConsentConfirmed(false);
    if (!file) return;
    setFileName(file.name);
    try {
      setParsed(parseWaitlistCsv(await file.text()));
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Could not read that file.");
    }
  }

  async function handleImport() {
    if (!parsed || parsed.rows.length === 0 || !consentConfirmed || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const result = await importWaitlist(parsed.rows);
      setImportResult(result);
      setParsed(null);
      setConsentConfirmed(false);
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (err) {
      setImportError(errorMessage(err));
    } finally {
      setImporting(false);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Waitlist"
        description={
          loading
            ? "Toronto launch signups"
            : `${total} ${total === 1 ? "person" : "people"} on the Toronto launch waitlist`
        }
      >
        <button
          onClick={() => downloadCsv(entries)}
          disabled={loading || entries.length === 0}
          className="inline-flex items-center gap-2 rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-50 text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </AdminPageHeader>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-[#F0E2D4] rounded-2xl shadow-sm p-5">
          <p className="font-campton text-xs font-semibold uppercase tracking-wide text-[#868686] mb-2">
            Total signups
          </p>
          <p className="font-recoleta text-[#222021] text-2xl md:text-3xl">
            {loading ? "…" : total}
          </p>
        </div>
        <div className="bg-white border border-[#F0E2D4] rounded-2xl shadow-sm p-5">
          <p className="font-campton text-xs font-semibold uppercase tracking-wide text-[#868686] mb-2">
            Showing
          </p>
          <p className="font-recoleta text-[#222021] text-2xl md:text-3xl">
            {loading ? "…" : visible.length}
          </p>
        </div>
      </div>

      {bySource.length > 0 && (
        <AdminCard title="Signups by source" className="mb-6 pb-5">
          <div className="flex flex-wrap gap-2 px-5">
            {bySource.map((row) => (
              <span key={row.source} className="rounded-full bg-[#FFF1E4] px-4 py-1.5 font-campton text-sm text-[#222021]">
                {row.source}: <strong>{row.count}</strong>
              </span>
            ))}
          </div>
        </AdminCard>
      )}

      <AdminCard className="overflow-hidden mb-6">
        <div className="px-5 pt-5 pb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#B8AFA6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, source, budget or UTM…"
              aria-label="Search waitlist"
              className={`${adminInputClass} w-full pl-9`}
            />
          </div>
          {query && (
            <p className="font-campton text-sm text-[#868686]">
              {visible.length} of {entries.length} match “{query}”
            </p>
          )}
        </div>

        {loading ? (
          <LoadingState label="Loading waitlist…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState
            message={
              entries.length === 0
                ? "No waitlist signups yet. New signups from the home page and footer will show up here."
                : "Nobody matches that search."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${adminTableClass} min-w-[1180px]`}>
              <thead>
                <tr>
                  <th className={adminThClass}>Name</th>
                  <th className={adminThClass}>Email</th>
                  <th className={adminThClass}>Meals / week</th>
                  <th className={adminThClass}>Weekly budget</th>
                  <th className={adminThClass}>Source</th>
                  <th className={adminThClass}>UTM</th>
                  <th className={adminThClass}>Consent</th>
                  <th className={adminThClass}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((entry) => (
                  <tr key={entry._id || entry.email} className="hover:bg-[#FFF9F0]">
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.name || "—"}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.email}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.mealsPerWeek || "—"}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>{entry.weeklyBudget || "—"}</td>
                    <td className={`${adminTdClass} break-all min-w-[220px] max-w-[280px]`}>{entry.source || "—"}</td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>
                      {[entry.utmSource, entry.utmMedium, entry.utmCampaign]
                        .filter(Boolean)
                        .join(" / ") || "—"}
                    </td>
                    <td className={adminTdClass}>
                      {entry.consent === undefined ? "—" : entry.consent ? "Yes" : "No"}
                    </td>
                    <td className={`${adminTdClass} whitespace-nowrap`}>
                      {formatDateTime(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <AdminCard title="Import from Google Sheets" className="pb-5">
        <div className="px-5 space-y-4">
          <p className="font-campton text-sm text-[#55504B] leading-relaxed">
            Bringing over signups collected elsewhere (for example a Google Form)?
            In Google Sheets choose <strong>File → Download → Comma-separated values (.csv)</strong>,
            then upload that file here. The sheet needs a header row with an{" "}
            <code className="bg-[#FFF1E4] rounded px-1">email</code> column;{" "}
            <code className="bg-[#FFF1E4] rounded px-1">name</code> and{" "}
            <code className="bg-[#FFF1E4] rounded px-1">source</code>,{" "}
            <code className="bg-[#FFF1E4] rounded px-1">meals_per_week</code>,{" "}
            <code className="bg-[#FFF1E4] rounded px-1">weekly_budget</code> and{" "}
            <code className="bg-[#FFF1E4] rounded px-1">utm_source</code> /{" "}
            <code className="bg-[#FFF1E4] rounded px-1">utm_medium</code> /{" "}
            <code className="bg-[#FFF1E4] rounded px-1">utm_campaign</code> columns are
            picked up when present (the same columns Export CSV produces, so an
            export can be re-imported). People already on the waitlist are skipped,
            not duplicated.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-full border border-[#E8D9C8] hover:border-[#FF7C36] bg-white font-campton text-sm font-semibold text-[#222021] px-5 py-2.5 cursor-pointer">
              <Upload className="w-4 h-4 text-[#FF7C36]" />
              Choose CSV file
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            {fileName && (
              <span className="font-campton text-sm text-[#868686]">{fileName}</span>
            )}
          </div>

          {parsed && (
            <div className="rounded-xl bg-[#FFF9F0] border border-[#F0E2D4] px-4 py-3 space-y-3">
              <p className="font-campton text-sm text-[#222021]">
                Found <strong>{parsed.rows.length}</strong>{" "}
                {parsed.rows.length === 1 ? "person" : "people"} to import
                {parsed.skipped > 0 &&
                  ` (${parsed.skipped} ${parsed.skipped === 1 ? "row" : "rows"} skipped: missing/invalid email or duplicate in the file)`}
                .
              </p>
              <label className="flex items-start gap-2.5 font-campton text-sm text-[#55504B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF7C36]"
                />
                <span>
                  I confirm everyone in this file agreed to receive FoodGenie
                  launch emails. They will be imported with consent recorded.
                </span>
              </label>
              <button
                onClick={handleImport}
                disabled={parsed.rows.length === 0 || !consentConfirmed || importing}
                className="rounded-full bg-[#FF7C36] hover:bg-[#FF6B1F] disabled:opacity-50 text-white font-campton text-sm font-semibold px-5 py-2.5 cursor-pointer"
              >
                {importing
                  ? "Importing…"
                  : `Import ${parsed.rows.length} ${parsed.rows.length === 1 ? "person" : "people"}`}
              </button>
            </div>
          )}

          {importError && (
            <p role="alert" className="font-campton text-sm text-red-700">
              {importError}
            </p>
          )}

          {importResult && (
            <p role="status" className="font-campton text-sm text-[#222021] bg-[#FFF1E4] border border-[#FFD4B3] rounded-xl px-4 py-3">
              Import done: {importResult.imported} added
              {importResult.alreadyOnWaitlist > 0 &&
                `, ${importResult.alreadyOnWaitlist} already on the waitlist`}
              {importResult.failed > 0 && `, ${importResult.failed} failed`}.
            </p>
          )}
        </div>
      </AdminCard>
    </div>
  );
}
