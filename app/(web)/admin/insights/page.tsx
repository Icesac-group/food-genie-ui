"use client";
import React, { useCallback, useEffect, useState } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import {
  AdminInsights,
  InsightRow,
  getAdminInsights,
} from "@/lib/api/favourites";
import {
  AdminCard,
  AdminPageHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/PageLayout/Admin/admin-ui";

function InsightList({
  rows,
  unitLabel,
  emptyMessage,
}: {
  rows: InsightRow[];
  unitLabel: (row: InsightRow) => string;
  emptyMessage: string;
}) {
  if (rows.length === 0) return <EmptyState message={emptyMessage} />;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ol className="divide-y divide-[#F7EDE0] px-5 py-2">
      {rows.map((row, index) => (
        <li key={row.meal._id} className="py-3">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-campton text-sm text-[#222021]">
              <span className="mr-2 font-semibold text-[#FF7C36]">
                {index + 1}.
              </span>
              {row.meal.name}
              {row.meal.category && (
                <span className="ml-2 text-xs text-[#B0B0B0]">
                  {row.meal.category}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap font-campton text-sm font-semibold text-[#222021]">
              {unitLabel(row)}
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-[#FFF1E4]"
            role="img"
            aria-label={`${row.meal.name}: ${unitLabel(row)}`}
          >
            <div
              className="h-full rounded-full bg-[#FF7C36]"
              style={{ width: `${Math.max(4, (row.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AdminInsightsPage() {
  const [insights, setInsights] = useState<AdminInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setInsights(await getAdminInsights());
    } catch {
      // Endpoint may not be shipped yet — show a calm empty/error state
      // rather than crashing the admin shell.
      setInsights(null);
      setError(
        "Insights aren't available yet. Once customers start favouriting and ordering meals, the leaders will show up here."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <AdminPageHeader
        title="Insights"
        description="What customers love most — favourites and orders"
      />
      {loading ? (
        <AdminCard>
          <LoadingState label="Loading insights…" />
        </AdminCard>
      ) : error || !insights ? (
        <AdminCard>
          <ErrorState message={error ?? "Insights unavailable."} onRetry={load} />
        </AdminCard>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <AdminCard
            title="Most favourited"
            className="[&>h2]:flex [&>h2]:items-center [&>h2]:gap-2"
          >
            <p className="flex items-center gap-2 px-5 pb-1 font-campton text-xs text-[#B0B0B0]">
              <Heart className="h-3.5 w-3.5 text-[#FF7C36]" aria-hidden="true" />
              Meals customers have saved with the heart button
            </p>
            <InsightList
              rows={insights.mostFavourited}
              unitLabel={(row) =>
                row.count === 1 ? "1 favourite" : `${row.count} favourites`
              }
              emptyMessage="No favourites yet. When customers start saving meals, the most-loved ones will appear here."
            />
          </AdminCard>
          <AdminCard title="Most ordered">
            <p className="flex items-center gap-2 px-5 pb-1 font-campton text-xs text-[#B0B0B0]">
              <ShoppingBag className="h-3.5 w-3.5 text-[#FF7C36]" aria-hidden="true" />
              Units ordered across all orders
            </p>
            <InsightList
              rows={insights.mostOrdered}
              unitLabel={(row) =>
                row.orders !== undefined
                  ? `${row.count} units · ${row.orders} orders`
                  : row.count === 1
                    ? "1 unit"
                    : `${row.count} units`
              }
              emptyMessage="No orders yet. Once orders come in, the best sellers will appear here."
            />
          </AdminCard>
        </div>
      )}
    </div>
  );
}
