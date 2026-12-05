import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart } from "@/components/admin/bar-chart";
import { getFunnel, type DashboardRangeQuery, type FunnelData } from "@/services/admin";

export function FunnelSection({ range }: { range: DashboardRangeQuery }) {
  const [data, setData] = React.useState<FunnelData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    getFunnel(range)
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

  if (error) return <p className="text-destructive text-sm">{error}</p>;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-foreground text-lg font-semibold">Early access funnel</h2>

      <Card>
        <CardHeader>
          <CardTitle>
            Visitors → CTA Clicks → Form Starts → Successful Submissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-stretch gap-4">
            {data.stages.map((stage, index) => (
              <React.Fragment key={stage.label}>
                <div className="flex min-w-[8rem] flex-col gap-1 rounded-md border border-border p-[var(--spacing-panel)]">
                  <span className="text-muted-foreground text-xs">{stage.label}</span>
                  <span className="text-metric-md text-foreground font-mono tabular-nums">
                    {stage.count}
                  </span>
                </div>
                {index < data.stageConversionRates.length && (
                  <div className="flex flex-col items-center justify-center text-xs text-muted-foreground">
                    <span>→</span>
                    <span>{data.stageConversionRates[index].toFixed(1)}%</span>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
          <p className="text-muted-foreground mt-4 text-sm">
            Overall visitor-to-lead conversion: {data.overallConversionRate.toFixed(2)}%
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Successful submissions by day</CardTitle>
        </CardHeader>
        <CardContent>
          <BarChart
            data={data.dailyTrend.map((point) => ({
              label: point.date.slice(5),
              value: point.submissions,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
