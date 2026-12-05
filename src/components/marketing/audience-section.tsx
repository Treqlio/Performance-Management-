import { Icon } from "@/components/marketing/icon";
import { audienceHeading, audienceItems } from "@/content/audience";

export function AudienceSection() {
  const [primary, ...secondary] = audienceItems;

  return (
    <section id="who-its-for" className="border-border scroll-mt-24 border-t">
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium">
            {audienceHeading.eyebrow}
          </p>
          <h2 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
            {audienceHeading.title}
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            {audienceHeading.description}
          </p>
        </div>

        <div className="mt-12">
          {/* Primary: HR, given a distinct typographic treatment — a larger
              icon and heading, no box — so the hierarchy is unmistakable
              without introducing a filled card. Everyone else is secondary. */}
          <div className="border-border flex items-start gap-5 border-b pb-8">
            <div className="bg-primary text-primary-foreground flex size-12 shrink-0 items-center justify-center rounded-full">
              <Icon name={primary.icon} className="size-6" />
            </div>
            <div>
              <h3 className="text-foreground text-xl font-semibold">
                {primary.title}
              </h3>
              <p className="text-muted-foreground mt-1.5 max-w-xl">
                {primary.description}
              </p>
            </div>
          </div>

          {/* Secondary audiences: the same plain, rule-divided columns used
              in Differentiation just above — one visual language for both
              sections, not a card grid. */}
          <div className="divide-border border-border mt-8 divide-y sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {secondary.map((item) => (
              <div
                key={item.title}
                className="py-6 first:pt-0 sm:px-8 sm:py-0 sm:first:pl-0 sm:last:pr-0"
              >
                <Icon name={item.icon} className="text-muted-foreground size-5" />
                <h3 className="text-foreground mt-4 text-base font-semibold">
                  {item.title}
                </h3>
                <p className="text-muted-foreground mt-2 text-sm">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
