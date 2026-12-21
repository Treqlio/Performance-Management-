import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";

import { Icon } from "@/components/marketing/icon";
import {
  currentVsTreqlioHeading,
  todayWorkflow,
  treqlioPillars,
  connectionNote,
  shiftTransition,
} from "@/content/current-vs-treqlio";
import { useHydrationSafeReducedMotion } from "@/hooks";
import { ease } from "@/utils/animations";

/** The "Today" workflow — a plain, borderless list divided by hairlines.
 *  No card, no bordered icon circles, no dashed connector: fragmentation
 *  is communicated by restraint (small muted labels, thin rules), not by a
 *  dashed-outline diagram. */
function TodayColumn() {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
        Today
      </p>
      <h3 className="text-foreground mt-2 text-lg font-semibold">
        How KPI management often works
      </h3>

      <ol className="border-border/70 mt-6 flex flex-col divide-y divide-border/70 border-t">
        {todayWorkflow.map((step) => (
          <li key={step.label} className="flex items-start gap-3 py-4">
            <Icon
              name={step.icon}
              className="text-muted-foreground mt-0.5 size-4 shrink-0"
            />
            <div>
              <p className="text-foreground text-sm font-medium">
                {step.label}
              </p>
              {step.description && (
                <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                  {step.description}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The Treqlio side: four large typographic entries read as one sequence
 *  (Set → Align → Track → Review), not four bordered cards. A single thin
 *  rule threads through the icons and draws in once, on scroll — the "rule
 *  reveal" is the section's one deliberate motion moment, not a
 *  continuously scroll-linked effect. */
function TreqlioSequence() {
  const shouldReduceMotion = useHydrationSafeReducedMotion();

  return (
    <div>
      <p className="text-primary text-xs font-semibold uppercase tracking-wide">
        Treqlio
      </p>
      <h3 className="text-foreground mt-2 text-lg font-semibold">
        Organized around four ideas
      </h3>

      <div className="relative mt-10">
        <motion.div
          aria-hidden="true"
          className="bg-border absolute inset-x-0 top-[22px] hidden h-px origin-left lg:block"
          data-reveal
          initial={shouldReduceMotion ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.9, ease: ease.outExpo }}
        />

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {treqlioPillars.map((pillar) => (
            <div key={pillar.label} className="relative">
              <span className="bg-primary text-primary-foreground relative z-10 flex size-11 items-center justify-center rounded-full">
                <Icon name={pillar.icon} className="size-5" />
              </span>
              <p className="font-display text-foreground mt-4 text-2xl font-semibold tracking-tight">
                {pillar.label}
              </p>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {pillar.tagline}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The landing page's entire problem → solution story, in one place. This
 * is deliberately the first section after Hero — there is no separate
 * "the problem" section before it, because that would just restate this
 * same workflow twice. The Today column names who does each step (manager,
 * employee, HR) and why it's fragmented; the Treqlio side is a single
 * typographic sequence (Set / Align / Track / Review), deliberately
 * stopping short of the underlying product mechanics — that level of
 * detail belongs in the product and its screenshots (Product Story next),
 * not in public landing-page copy.
 */
export function CurrentVsTreqlio() {
  return (
    <section id="comparison" className="border-border scroll-mt-24 border-t">
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium">
            {currentVsTreqlioHeading.eyebrow}
          </p>
          <h2 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
            {currentVsTreqlioHeading.title}
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            {currentVsTreqlioHeading.description}
          </p>
        </div>

        <div className="relative mt-14 grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div
            aria-hidden="true"
            className="bg-border absolute inset-y-0 left-1/2 hidden w-px lg:block"
          />
          <TodayColumn />
          <TreqlioSequence />
        </div>

        <p className="text-muted-foreground border-border mt-14 border-t pt-6 text-sm">
          {connectionNote}
        </p>

        <div className="mt-14 flex flex-col items-center gap-1.5 text-center">
          <p className="text-primary text-xs font-semibold uppercase tracking-wide">
            {shiftTransition.eyebrow}
          </p>
          <p className="text-foreground text-lg font-medium">
            {shiftTransition.line}
          </p>
          <ChevronDown aria-hidden="true" className="text-muted-foreground mt-1 size-5" />
        </div>
      </div>
    </section>
  );
}
