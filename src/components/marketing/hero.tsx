import * as React from "react";
import { ArrowRight } from "lucide-react";
import {
  motion,
  useScroll,
  useTransform,
  useMotionTemplate,
} from "framer-motion";

import { Button } from "@/components/ui/button";
import { DashboardPreview } from "@/components/marketing/dashboard-preview";
import { hero } from "@/content/hero";
import { staggerContainer, staggerItem, transition } from "@/utils/animations";
import { trackEvent } from "@/utils/analytics";
import { useHydrationSafeReducedMotion, useMediaQuery } from "@/hooks";

/** Colors just the headline's final word in the brand accent — a
 *  typographic emphasis technique, not new copy. `hero.headline` stays the
 *  single source of truth; this only splits it for styling. */
function Headline({ text, className }: { text: string; className?: string }) {
  const words = text.trim().split(" ");
  const last = words.pop();
  return (
    <h1 className={className}>
      {words.join(" ")} <span className="text-primary">{last}</span>
    </h1>
  );
}

/** The panel used to be the 7th item in a 0.12s text stagger; it keeps
 *  that same arrival time now that the text no longer animates. */
const HERO_PANEL_DELAY = 6 * 0.12;

export function Hero() {
  const shouldReduceMotion = useHydrationSafeReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const enableScrollFx = isDesktop && !shouldReduceMotion;

  const sectionRef = React.useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  // Over the hero's own scroll-out range (roughly the first slice of the
  // page), the crop mask recedes a little and the panel settles/scales
  // down — a small "there's more below" cue. Collapsed to a no-op range
  // when disabled, rather than branching the JSX, so the hooks above still
  // run unconditionally either way.
  const maskStop = useTransform(
    scrollYProgress,
    [0, 1],
    enableScrollFx ? [78, 92] : [78, 78]
  );
  const maskImage = useMotionTemplate`linear-gradient(to bottom, black ${maskStop}%, transparent 100%)`;
  const panelScale = useTransform(
    scrollYProgress,
    [0, 1],
    enableScrollFx ? [1, 0.96] : [1, 1]
  );
  const panelY = useTransform(
    scrollYProgress,
    [0, 1],
    enableScrollFx ? [0, -14] : [0, 0]
  );

  return (
    <section ref={sectionRef} className="bg-background relative isolate overflow-hidden">
      {/* A soft, low-opacity teal wash behind the product panel — the
          reference's hero sits on a plain light surface with only a hint
          of ambient depth behind the product image, not a decorative
          gradient in its own right. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 flex w-[60%] items-center justify-center blur-3xl"
      >
        <div className="bg-secondary h-[420px] w-[520px] rounded-full opacity-60" />
      </div>

      <motion.div
        className="relative mx-auto grid max-w-6xl gap-16 px-[var(--spacing-gutter)] pb-[var(--spacing-section)] pt-[var(--spacing-section-lg)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-8 lg:px-[var(--spacing-gutter-lg)] lg:pb-[var(--spacing-section-lg)] lg:pt-[calc(var(--spacing-section-lg)+1rem)]"
        variants={staggerContainer(0, HERO_PANEL_DELAY)}
        initial={shouldReduceMotion ? "visible" : "hidden"}
        animate="visible"
      >
        {/* The text column is plain, static markup — no entrance
            animation. The subheading is the page's LCP element, and
            Lighthouse only counts it once it's fully opaque, so fading the
            copy in cost ~1s of LCP on mobile. Only the product panel below
            keeps its entrance. */}
        <div className="lg:max-w-md">
          <p className="text-muted-foreground flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
            <span aria-hidden="true" className="bg-primary size-1.5 rounded-full" />
            {hero.eyebrow}
          </p>

          {/* Deliberately large and tight — the one thing on the page
              that should feel oversized. */}
          <Headline
            text={hero.headline}
            className="text-foreground mt-6 text-balance text-4xl font-medium leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.5rem]"
          />

          <p className="text-muted-foreground mt-5 text-pretty text-lg">
            {hero.subheadline}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <a
                href={hero.primaryCta.href}
                onClick={() => trackEvent("hero_primary_cta_click")}
              >
                {hero.primaryCta.label}
                <ArrowRight className="size-4" />
              </a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a
                href={hero.secondaryCta.href}
                onClick={() => {
                  trackEvent("hero_secondary_cta_click");
                  trackEvent("product_demo_click");
                }}
              >
                {hero.secondaryCta.label}
              </a>
            </Button>
          </div>

          <p className="text-muted-foreground mt-5 text-sm">
            {hero.audienceSignal}
          </p>

          <p className="text-muted-foreground/70 mt-2 text-xs">
            {hero.disclaimer}
          </p>
        </div>

        {/* One entrance beat, not three: this wrapper is the hero's only
            animated child, delayed (HERO_PANEL_DELAY) so it still arrives
            after the text has been read, with its own longer duration so it
            visibly settles. DashboardPreview no
            longer animates its own root — see revealDelay below — so
            there's a single, deliberate "text, then CTA, then product"
            rhythm instead of the panel and its internal cards racing to
            animate on their own independent timers.

            The panel is deliberately allowed to run wider than its own
            grid column (lg:w-[125%]) and justify toward the section edge,
            so on desktop it visibly extends past the text column's
            measure rather than sitting boxed inside a symmetric split —
            the product, not a card containing the product, is the visual
            weight of the Hero. */}
        <motion.div
          data-reveal
          variants={staggerItem}
          transition={{ ...transition.entrance, duration: 0.6 }}
          className="flex justify-center lg:justify-start"
        >
          <motion.div
            className="relative max-h-[440px] w-full max-w-lg shrink-0 overflow-hidden lg:max-h-[560px] lg:w-[125%] lg:max-w-none"
            style={{ maskImage, WebkitMaskImage: maskImage }}
          >
            <motion.div style={enableScrollFx ? { scale: panelScale, y: panelY } : undefined}>
              <DashboardPreview revealDelay={0.3} />
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
