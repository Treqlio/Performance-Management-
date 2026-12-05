import * as React from "react";

import { fetchPublicStats, type PublicStats } from "@/services/public-stats";

/**
 * Disabled by default — renders nothing until an admin enables it from the
 * private dashboard's Settings tab. Fetches client-side so toggling it in
 * Configuration takes effect on the next page load with no redeploy.
 */
export function PublicStatsSection() {
  const [stats, setStats] = React.useState<PublicStats | null>(null);

  React.useEffect(() => {
    fetchPublicStats().then(setStats);
  }, []);

  if (!stats || !stats.enabled || !stats.stats?.length) return null;

  return (
    <section className="border-border border-t">
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] py-[var(--spacing-section-sm)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="text-center">
          <h2 className="text-foreground text-2xl font-medium tracking-tight sm:text-3xl">
            {stats.title}
          </h2>
          {stats.description && (
            <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-base">
              {stats.description}
            </p>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-10">
          {stats.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col items-center">
              <span className="font-mono text-metric-lg text-primary tabular-nums">
                {stat.value}
              </span>
              <span className="text-muted-foreground mt-1 text-sm">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
