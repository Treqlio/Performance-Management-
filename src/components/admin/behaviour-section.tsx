import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, HorizontalBarList } from "@/components/admin/bar-chart";
import { getBehaviour, type BehaviourData, type DashboardRangeQuery } from "@/services/admin";

function toList(record: Record<string, number>): { label: string; value: number }[] {
  return Object.entries(record)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function BehaviourSection({ range }: { range: DashboardRangeQuery }) {
  const [data, setData] = React.useState<BehaviourData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    getBehaviour(range)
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

  const scrollData = (["25", "50", "75", "100"] as const).map((depth) => ({
    label: `${depth}%`,
    value: data.scrollDepthDistribution[depth],
  }));

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-foreground text-lg font-semibold">Visitor behaviour</h2>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Most visited pages</CardTitle>
          </CardHeader>
          <CardContent>
            <HorizontalBarList data={data.topPages.map((p) => ({ label: p.url, value: p.views }))} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>CTA performance</CardTitle>
          </CardHeader>
          <CardContent>
            <HorizontalBarList data={toList(data.ctaPerformance)} colorVar="var(--color-chart-2)" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scroll depth</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={scrollData} colorVar="var(--color-chart-3)" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Device &amp; browser</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <HorizontalBarList data={toList(data.deviceDistribution)} colorVar="var(--color-chart-4)" />
            <HorizontalBarList data={toList(data.browserDistribution)} colorVar="var(--color-chart-5)" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
