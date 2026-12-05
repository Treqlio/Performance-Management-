import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  productStoryIntro,
  productStoryHeading,
  productStoryStages,
} from "@/content/product-story";
import { trackEvent } from "@/utils/analytics";
import { transition, slideUp } from "@/utils/animations";
import { cn } from "@/utils";

/**
 * The active stage's screenshot: a single sharp, cropped frame (reusing the
 * stage's tuned `focal`/`zoom` values, unchanged), not a blurred backdrop
 * behind a smaller "window." One real, legible product screen at a time —
 * credible evidence, not a mystery — with the crop itself doing the work of
 * keeping the visitor curious about the other five stages.
 */
function StoryVisual({
  stage,
  eager,
}: {
  stage: (typeof productStoryStages)[number];
  eager: boolean;
}) {
  return (
    <div className="border-border bg-card relative aspect-[3/2] w-full overflow-hidden rounded-[var(--radius-xl)] border shadow-lg">
      <img
        src={stage.image}
        alt={stage.imageAlt}
        width={1536}
        height={1024}
        className="h-full w-full object-cover"
        style={{
          objectPosition: stage.focal,
          transform: `scale(${stage.zoom})`,
          transformOrigin: stage.focal,
        }}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
      />
      <p className="bg-hero/85 text-hero-foreground absolute right-4 top-4 rounded-[var(--radius-sm)] px-2.5 py-1 text-[11px] font-medium">
        In development
      </p>
    </div>
  );
}

/**
 * The product showcase that pays off Current vs Treqlio: one large,
 * dominant screenshot at a time, with a slim text-tab stage nav (not a
 * strip of six thumbnail cards) making it clear the same product covers
 * the whole performance journey. Replaces the old How It Works, one-example
 * KPI Showcase, and full-disclosure product teaser sections — their jobs
 * all converge here into a single narrative.
 */
export function ProductStory() {
  const [activeId, setActiveId] = React.useState(productStoryStages[0].id);
  const shouldReduceMotion = useReducedMotion();
  const stage =
    productStoryStages.find((s) => s.id === activeId) ?? productStoryStages[0];

  function selectStage(id: string) {
    setActiveId(id);
    trackEvent("product_story_stage_select", { stage: id });
  }

  return (
    <section id="product-story" className="border-border scroll-mt-24 border-t">
      <motion.div
        className="mx-auto max-w-5xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]"
        initial={shouldReduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={slideUp}
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-primary text-sm font-medium">
            {productStoryIntro.eyebrow}
          </p>
          <h2 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
            {productStoryIntro.title}
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            {productStoryIntro.description}
          </p>
        </div>

        {/* A slim, editorial text-tab nav — an underline indicator, not a
            boxed pill group — so switching stages reads as browsing one
            product, not picking between six separate feature cards. */}
        <Tabs value={activeId} onValueChange={selectStage} className="mt-10">
          <div className="border-border -mx-[var(--spacing-gutter)] overflow-x-auto border-b px-[var(--spacing-gutter)] lg:mx-0 lg:justify-center lg:overflow-visible lg:px-0">
            <TabsList className="h-auto w-max flex-nowrap justify-start gap-6 rounded-none border-0 bg-transparent p-0 lg:w-full lg:justify-center">
              {productStoryStages.map((s) => (
                <TabsTrigger
                  key={s.id}
                  value={s.id}
                  className={cn(
                    "shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-0.5 pb-3 text-sm font-medium text-muted-foreground shadow-none",
                    "data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
                  )}
                >
                  {s.tabLabel}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>

        {/* One large, dominant visual — a quiet scale + crossfade between
            stages, not a slide or wipe. Restrained enough to feel like a
            polished product tour, not an animation showcase. */}
        <div className="mt-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={stage.id}
              initial={
                shouldReduceMotion ? false : { opacity: 0, scale: 1.02 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.98 }}
              transition={transition.entrance}
            >
              <StoryVisual
                stage={stage}
                eager={stage.id === productStoryStages[0].id}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={stage.id}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={transition.base}
            className="mx-auto mt-6 max-w-xl text-center"
          >
            <p className="text-primary text-sm font-medium italic">
              {stage.prompt}
            </p>
            <h3 className="text-foreground mt-2 text-xl font-semibold">
              {stage.title}
            </h3>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              {stage.description}
            </p>
          </motion.div>
        </AnimatePresence>

        <p className="text-muted-foreground mx-auto mt-8 max-w-2xl text-center text-sm">
          {productStoryHeading.description}
        </p>
      </motion.div>
    </section>
  );
}
