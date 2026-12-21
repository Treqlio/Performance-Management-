import * as React from "react";
import { motion, useReducedMotion, animate } from "framer-motion";
import { MousePointer2 } from "lucide-react";

import { Icon } from "@/components/marketing/icon";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { heroPreview } from "@/content/hero";
import type { KpiStatus } from "@/content/types";
import { staggerContainer, staggerItem } from "@/utils/animations";
import { calcProgress, formatKPIValue } from "@/utils/format";
import { cn } from "@/utils";
import { useMounted } from "@/hooks";

/**
 * The hero's product visualization.
 *
 * This intentionally renders as a fixed "screenshot" of the light-mode
 * product UI — its colors reference the raw neutral/teal scale directly
 * (not the semantic --color-card/--color-foreground tokens), so it looks
 * the same regardless of whether the marketing site itself is in light or
 * dark mode. Same rationale as --color-sidebar / --color-hero in
 * globals.css: this is a fixed brand asset, not a themed surface.
 *
 * Leads with one employee's KPI, then zooms out to their team — the
 * individual → team story this whole page is built around — rather than a
 * generic revenue-style headline metric, so the preview reads as "employee
 * KPI management" on first glance, not "business analytics dashboard."
 */

const STATUS_LABEL: Record<KpiStatus, string> = {
  "on-track": "On track",
  "at-risk": "Needs attention",
  "off-track": "Off track",
  "not-started": "Not started",
};

/** Animates a number from 0 to `value` on mount, formatted with the given
 *  precision. Updates the DOM text node directly (via ref) rather than React
 *  state, so a short animation doesn't trigger a re-render per frame.
 *  Respects prefers-reduced-motion by snapping straight to the final value. */
function CountUp({
  value,
  prefix = "",
  suffix = "",
  decimals = 1,
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const valueRef = React.useRef<HTMLSpanElement>(null);
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (shouldReduceMotion) {
      if (valueRef.current) {
        valueRef.current.textContent = `${prefix}${value.toFixed(decimals)}${suffix}`;
      }
      return;
    }

    const controls = animate(0, value, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        if (valueRef.current) {
          valueRef.current.textContent = `${prefix}${latest.toFixed(decimals)}${suffix}`;
        }
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prefix/suffix/decimals are static per-instance
  }, [value, shouldReduceMotion]);

  // The markup holds the final value (so prerendered HTML, crawlers and
  // no-JS visitors see the real figure); the effect above restarts the
  // count from 0 on mount. The hero panel is still invisible (entrance
  // not started) at that point, so visitors never see the final value
  // flash before the count-up.
  return (
    <span ref={valueRef} className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** Fixed light-mode status colors for the "other employees" rows below,
 *  deliberately bypassing the Badge component's dark-mode-aware variants —
 *  those reference --color-status-*-bg, which flips in .dark for real
 *  product UI. This preview is a fixed screenshot (see file-level note
 *  above), so its status colors must not flip when a visitor has the site
 *  in dark mode. */
const ROW_STATUS_STYLES = {
  "on-track": {
    label: "On track",
    className: "bg-[var(--color-success-100)] text-[var(--color-success-700)]",
  },
  "at-risk": {
    label: "Needs attention",
    className: "bg-[var(--color-warning-100)] text-[var(--color-warning-700)]",
  },
} as const satisfies Record<
  "on-track" | "at-risk",
  { label: string; className: string }
>;

/** Thin app-chrome bar — signals "this is a real window," not a graphic. */
function WindowChrome({ label }: { label: string }) {
  return (
    <div className="flex h-9 items-center gap-2 border-b border-[var(--color-neutral-200)] bg-[var(--color-neutral-50)] px-4">
      <span className="flex gap-1.5" aria-hidden="true">
        <span className="size-2 rounded-full bg-[var(--color-neutral-300)]" />
        <span className="size-2 rounded-full bg-[var(--color-neutral-300)]" />
        <span className="size-2 rounded-full bg-[var(--color-neutral-300)]" />
      </span>
      <span className="ml-1 font-mono text-[11px] text-[var(--color-neutral-500)]">
        {label}
      </span>
    </div>
  );
}

/** A small, slow, looping "someone is in here" cursor moving between two
 *  rows. Purely decorative — never announced to assistive tech, and
 *  skipped entirely under prefers-reduced-motion.
 *
 *  `useReducedMotion` only knows the real answer once mounted on the client
 *  (SSR always sees "no preference"), so this gates on `useMounted` first —
 *  otherwise a visitor with reduced motion enabled hits a hydration
 *  mismatch: the server renders the cursor, the client immediately doesn't. */
function AmbientCursor() {
  const shouldReduceMotion = useReducedMotion();
  const mounted = useMounted();
  if (mounted && shouldReduceMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute z-10 text-[var(--color-teal-600)]"
      initial={{ x: 210, y: 30, opacity: 0 }}
      animate={{
        x: [210, 210, 40, 40, 210],
        y: [30, 30, 78, 78, 30],
        opacity: [0, 1, 1, 1, 0],
      }}
      transition={{
        duration: 6,
        times: [0, 0.15, 0.5, 0.85, 1],
        repeat: Infinity,
        repeatDelay: 1.5,
        ease: "easeInOut",
        delay: 2.2,
      }}
    >
      <MousePointer2 className="size-4 drop-shadow-sm" fill="currentColor" />
    </motion.div>
  );
}

export interface DashboardPreviewProps {
  /** Seconds to hold before the internal card stagger begins. Lets the
   *  parent (Hero) own the panel's own entrance (opacity/scale/position) —
   *  this component no longer animates its own root — and simply delays
   *  its internal reveal until that outer entrance has had time to land,
   *  instead of both racing to animate at once from the same mount tick. */
  revealDelay?: number;
}

export function DashboardPreview({ revealDelay = 0.3 }: DashboardPreviewProps) {
  const { employeeKpi, teamSummary, otherEmployees } = heroPreview;
  const employeeProgress = calcProgress(
    employeeKpi.current,
    employeeKpi.target
  );
  const percentSuffix = employeeKpi.unit === "percentage" ? "%" : "";

  return (
    <div className="relative">
      <TooltipProvider delayDuration={200}>
        <motion.div
          aria-hidden="true"
          className="relative w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-neutral-200)] bg-[var(--color-neutral-0)] shadow-xl"
          variants={staggerContainer(0.08, revealDelay)}
          initial="hidden"
          animate="visible"
        >
          <WindowChrome label={heroPreview.windowLabel} />
          <AmbientCursor />

          <div className="flex flex-col gap-5 p-5">
            {/* Employee KPI card — the primary element visitors see first. */}
            <motion.div data-reveal variants={staggerItem}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-neutral-500)]">
                    <Icon name={employeeKpi.icon} className="size-3" />
                    {employeeKpi.department}
                  </p>
                  <p className="font-display mt-1 text-xl font-medium tracking-tight text-[var(--color-neutral-900)]">
                    {employeeKpi.employee}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--color-neutral-600)]">
                    {employeeKpi.kpiName}
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={-1}>
                      <Badge
                        variant={employeeKpi.status}
                        className="shrink-0 transition-transform duration-150 hover:scale-105"
                      >
                        {STATUS_LABEL[employeeKpi.status]}
                      </Badge>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    Target:{" "}
                    {formatKPIValue(employeeKpi.target, employeeKpi.unit)}
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] text-[var(--color-neutral-500)]">
                    Target
                  </p>
                  <p className="mt-0.5 font-mono text-sm text-[var(--color-neutral-800)]">
                    {formatKPIValue(employeeKpi.target, employeeKpi.unit)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--color-neutral-500)]">
                    Current
                  </p>
                  <p className="mt-0.5 font-mono text-sm text-[var(--color-neutral-800)]">
                    <CountUp
                      value={employeeKpi.current}
                      suffix={percentSuffix}
                      decimals={employeeKpi.current % 1 === 0 ? 0 : 1}
                    />
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <Progress
                  value={employeeProgress}
                  className="h-1.5 bg-[var(--color-neutral-200)] [&>div]:bg-[var(--color-teal-600)]"
                />
              </div>

              <p className="mt-2 text-[11px] text-[var(--color-neutral-500)]">
                Measurement period:{" "}
                <span className="font-mono text-[var(--color-neutral-700)]">
                  {employeeKpi.measurementPeriod}
                </span>
              </p>
            </motion.div>

            {/* Team view — zooms out from the employee above to their team. */}
            <motion.div
              data-reveal
              variants={staggerItem}
              className="grid grid-cols-3 divide-x divide-[var(--color-neutral-200)] border-y border-[var(--color-neutral-200)] py-3"
            >
              <div className="px-3 first:pl-0">
                <p className="font-mono text-lg font-medium tabular-nums text-[var(--color-neutral-900)]">
                  <CountUp value={teamSummary.employeeCount} decimals={0} />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-neutral-500)]">
                  {teamSummary.department} employees
                </p>
              </div>
              <div className="px-3">
                <p className="font-mono text-lg font-medium tabular-nums text-[var(--color-neutral-900)]">
                  <CountUp value={teamSummary.kpiCount} decimals={0} />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-neutral-500)]">
                  KPIs tracked
                </p>
              </div>
              <div className="px-3 last:pr-0">
                <p className="font-mono text-lg font-medium tabular-nums text-[var(--color-neutral-900)]">
                  <CountUp
                    value={teamSummary.onTrackPercent}
                    suffix="%"
                    decimals={0}
                  />
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-neutral-500)]">
                  On track
                </p>
              </div>
            </motion.div>

            {/* Other employees — shows the pattern repeats across the team,
                without repeating the full card above. */}
            <motion.div
              data-reveal
              variants={staggerItem}
              className="flex flex-col gap-3"
            >
              {otherEmployees.map((kpi) => {
                const status =
                  ROW_STATUS_STYLES[kpi.status as "on-track" | "at-risk"];
                return (
                  <div
                    key={kpi.employee}
                    className="flex flex-col gap-1.5 rounded-[var(--radius-md)] p-1.5 transition-colors duration-150 hover:bg-[var(--color-neutral-50)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-xs font-medium text-[var(--color-neutral-800)]">
                        {kpi.employee} · {kpi.kpiName}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          status.className
                        )}
                      >
                        {status.label}
                      </span>
                    </div>
                    <Progress
                      value={calcProgress(kpi.current, kpi.target)}
                      className="h-1.5 bg-[var(--color-neutral-200)] [&>div]:bg-[var(--color-teal-600)]"
                    />
                  </div>
                );
              })}
            </motion.div>

            {/* Recent activity — smallest screens only get the cards above;
                this feed is desktop-only detail. */}
            <motion.div
              data-reveal
              variants={staggerItem}
              className="hidden flex-col gap-2 border-t border-[var(--color-neutral-200)] pt-4 lg:flex"
            >
              <p className="text-[11px] font-medium text-[var(--color-neutral-500)]">
                Recent activity
              </p>
              {heroPreview.recentUpdates.map((update) => (
                <div
                  key={update.actor + update.action}
                  className="flex items-start gap-2 text-[11px] leading-relaxed"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1 size-1.5 shrink-0 rounded-full bg-[var(--color-teal-500)]"
                  />
                  <span className="text-[var(--color-neutral-600)]">
                    <span className="font-medium text-[var(--color-neutral-800)]">
                      {update.actor}
                    </span>{" "}
                    {update.action} · {update.timeAgo}
                  </span>
                </div>
              ))}
            </motion.div>

            <motion.p
              data-reveal
              variants={staggerItem}
              className="text-center text-[10px] uppercase tracking-wide text-[var(--color-neutral-400)]"
            >
              Illustrative data
            </motion.p>
          </div>
        </motion.div>
      </TooltipProvider>
    </div>
  );
}
