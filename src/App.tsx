import { MarketingLayout } from "@/components/layout/marketing-layout";
import { Hero } from "@/components/marketing/hero";
import { CurrentVsTreqlio } from "@/components/marketing/current-vs-treqlio";
import { ProductStory } from "@/components/marketing/product-story";
import { CategoryDistinction } from "@/components/marketing/category-distinction";
import { PublicStatsSection } from "@/components/marketing/public-stats-section";
import { AudienceSection } from "@/components/marketing/audience-section";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";

/**
 * The landing page. Section order is a single narrative, not a stack of
 * independent components: Current vs Treqlio carries the entire problem →
 * solution story on its own (the current, fragmented workflow on one
 * side; Treqlio's high-level approach — Set / Align / Track / Review — on
 * the other, deliberately stopping short of the underlying product
 * mechanics) — there is no separate "the problem" section before it,
 * since that would just restate the same workflow twice. From there:
 * visual proof of the product itself (Product Story) → why this stays
 * focused instead of becoming another HRMS (Category Distinction) → who
 * it's for (Audience) → objection handling (FAQ) → the ask (CTA).
 */
function App() {
  return (
    <MarketingLayout>
      <Hero />
      <CurrentVsTreqlio />
      <ProductStory />
      <CategoryDistinction />
      {/* Disabled by default, renders nothing until enabled from the
          private analytics dashboard's Settings tab — see
          public-stats-section.tsx. */}
      <PublicStatsSection />
      <AudienceSection />
      <Faq />
      <CtaSection />
    </MarketingLayout>
  );
}

export default App;
