import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, HorizontalBarList } from "@/components/admin/bar-chart";
import { getTraffic, type DashboardRangeQuery, type TrafficData } from "@/services/admin";

function toList(record: Record<string, number>): { label: string; value: number }[] {
  return Object.entries(record)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
}

export function TrafficSection({ range }: { range: DashboardRangeQuery }) {
  const [data, setData] = React.useState<TrafficData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    getTraffic(range)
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

  const bucketData = [
    { label: "Organic", value: data.byBucket.organic },
    { label: "Direct", value: data.byBucket.direct },
    { label: "Referral", value: data.byBucket.referral },
    { label: "Paid", value: data.byBucket.paid },
    { label: "Other", value: data.byBucket.other },
  ];

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-foreground text-lg font-semibold">Traffic</h2>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Traffic by channel</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={bucketData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily visitors</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart
              data={data.dailyTrend.map((point) => ({
                label: point.date.slice(5),
                value: point.visitors,
              }))}
              colorVar="var(--color-chart-2)"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By UTM source</CardTitle>
          </CardHeader>
          <CardContent>
            <HorizontalBarList data={toList(data.bySource)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By UTM medium</CardTitle>
          </CardHeader>
          <CardContent>
            <HorizontalBarList data={toList(data.byMedium)} colorVar="var(--color-chart-3)" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
