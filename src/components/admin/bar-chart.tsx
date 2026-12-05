// Hand-rolled SVG bar chart — this is an internal-only page, so a charting
// library (Recharts/Visx) would be disproportionate for a handful of
// simple distributions and trend lines. Uses the design system's
// chart-1..5 tokens so it reads as native, not bolted-on.
interface BarChartProps {
  data: { label: string; value: number }[];
  height?: number;
  colorVar?: string;
}

export function BarChart({ data, height = 120, colorVar = "var(--color-chart-1)" }: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((point) => (
        <div key={point.label} className="flex flex-1 flex-col items-center gap-1.5">
          <div
            className="w-full rounded-t-sm"
            style={{
              height: `${Math.max(2, (point.value / max) * (height - 24))}px`,
              backgroundColor: colorVar,
            }}
            title={`${point.label}: ${point.value}`}
          />
          <span className="text-muted-foreground w-full truncate text-center text-[10px]">
            {point.label}
          </span>
        </div>
      ))}
    </div>
  );
}

interface HorizontalBarListProps {
  data: { label: string; value: number }[];
  colorVar?: string;
}

export function HorizontalBarList({ data, colorVar = "var(--color-chart-1)" }: HorizontalBarListProps) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="flex flex-col gap-2.5">
      {data.map((point) => (
        <div key={point.label} className="flex items-center gap-3">
          <span className="text-foreground w-32 shrink-0 truncate text-sm">{point.label}</span>
          <div className="bg-muted h-2 flex-1 rounded-full">
            <div
              className="h-2 rounded-full"
              style={{ width: `${(point.value / max) * 100}%`, backgroundColor: colorVar }}
            />
          </div>
          <span className="text-muted-foreground w-10 shrink-0 text-right font-mono text-xs tabular-nums">
            {point.value}
          </span>
        </div>
      ))}
    </div>
  );
}
