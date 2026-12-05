import * as React from "react";

import { StatTile } from "@/components/admin/stat-tile";
import { RefreshButton } from "@/components/admin/refresh-button";
import { getOverview, refreshDashboard, type DashboardRangeQuery, type OverviewData } from "@/services/admin";

export function OverviewSection({ range }: { range: DashboardRangeQuery }) {
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    getOverview(range)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  async function handleRefresh() {
    try {
      const result = await refreshDashboard(range);
      setData(result);
      setLastRefreshedAt(result.lastRefreshedAt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-foreground text-lg font-semibold">Overview</h2>
        <RefreshButton onRefresh={handleRefresh} lastRefreshedAt={lastRefreshedAt} />
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Unique visitors" value={data.uniqueVisitors} />
          <StatTile label="Total sessions" value={data.totalSessions} />
          <StatTile label="Page views" value={data.pageViews} />
          <StatTile label="CTA clicks" value={data.ctaClicks} />
          <StatTile label="Product demo clicks" value={data.productDemoClicks} />
          <StatTile label="Form starts" value={data.formStarts} />
          <StatTile label="Successful submissions" value={data.successfulSubmissions} />
          <StatTile label="Conversion rate" value={`${data.conversionRate.toFixed(1)}%`} />
        </div>
      )}
    </div>
  );
}
