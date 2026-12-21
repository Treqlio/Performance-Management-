import { Icon } from "@/components/marketing/icon";
import { audienceHeading, audienceItems } from "@/content/audience";

export function AudienceSection() {
  return (
    <section id="who-its-for" className="scroll-mt-24 border-t border-border">
      <div className="mx-auto max-w-6xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-primary">
            {audienceHeading.eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            {audienceHeading.title}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            {audienceHeading.description}
          </p>
        </div>

        {/* The same plain, rule-divided columns as the category section just
            above — one visual language for both, not a card grid. */}
        <div className="mt-12 divide-y divide-border border-border sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {audienceItems.map((item) => (
            <div
              key={item.title}
              className="py-6 first:pt-0 sm:px-8 sm:py-0 sm:first:pl-0 sm:last:pr-0"
            >
              <Icon name={item.icon} className="size-5 text-muted-foreground" />
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
