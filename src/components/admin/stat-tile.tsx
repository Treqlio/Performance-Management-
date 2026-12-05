import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatTileProps {
  label: string;
  value: string | number;
  size?: "lg" | "md";
}

export function StatTile({ label, value, size = "lg" }: StatTileProps) {
  return (
    <Card>
      <CardHeader className="p-[var(--spacing-panel)] pb-0">
        <CardTitle className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-[var(--spacing-panel)] pt-2">
        <p
          className={
            size === "lg"
              ? "text-metric-lg text-foreground font-mono tabular-nums"
              : "text-metric-md text-foreground font-mono tabular-nums"
          }
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
