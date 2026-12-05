import { cn } from "@/utils";
import type { DashboardRangeQuery } from "@/services/admin";

interface DateRangeControlProps {
  value: DashboardRangeQuery;
  onChange: (query: DashboardRangeQuery) => void;
}

const PRESETS: { id: DashboardRangeQuery["range"]; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
];

export function DateRangeControl({ value, onChange }: DateRangeControlProps) {
  const isCustom = value.range === "custom";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="bg-muted inline-flex rounded-md p-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange({ range: preset.id })}
            className={cn(
              "rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
              value.range === preset.id
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange({ range: "custom", from: value.from, to: value.to })}
          className={cn(
            "rounded-sm px-3 py-1.5 text-sm font-medium transition-colors",
            isCustom ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          Custom
        </button>
      </div>

      {isCustom && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={value.from ?? ""}
            onChange={(event) => onChange({ ...value, range: "custom", from: event.target.value })}
            className="border-input bg-background rounded-md border px-2 py-1.5 text-sm"
          />
          <span className="text-muted-foreground text-sm">to</span>
          <input
            type="date"
            value={value.to ?? ""}
            onChange={(event) => onChange({ ...value, range: "custom", to: event.target.value })}
            className="border-input bg-background rounded-md border px-2 py-1.5 text-sm"
          />
        </div>
      )}
    </div>
  );
}
