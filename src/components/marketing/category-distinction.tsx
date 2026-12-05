import { Icon } from "@/components/marketing/icon";
import {
  categoryHeading,
  categoryItems,
  categorySupportingPoints,
} from "@/content/category";
import { cn } from "@/utils";

export function CategoryDistinction() {
  return (
    <section
      id="category"
      className="border-border bg-muted/40 scroll-mt-24 border-t"
    >
      <div className="mx-auto max-w-5xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium">
            {categoryHeading.eyebrow}
          </p>
          <h2 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
            {categoryHeading.title}
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            {categoryHeading.description}
          </p>
        </div>

        {/* Three columns, not three cards — separated by thin rules, with
            the Treqlio column distinguished by weight and brand color
            rather than a filled background. */}
        <div className="border-border divide-border mt-12 divide-y border-t sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:border-t-0">
          {categoryItems.map((item) => (
            <div
              key={item.title}
              className="py-6 first:pt-0 sm:px-8 sm:py-0 sm:first:pl-0 sm:last:pr-0"
            >
              <Icon
                name={item.icon}
                className={cn(
                  "size-6",
                  item.featured ? "text-primary" : "text-muted-foreground"
                )}
              />
              <h3
                className={cn(
                  "mt-4 text-base",
                  item.featured
                    ? "text-primary font-semibold"
                    : "text-foreground font-medium"
                )}
              >
                {item.title}
              </h3>
              <p className="text-muted-foreground mt-2 text-sm">
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <div className="border-border mt-10 grid gap-6 border-t pt-8 sm:grid-cols-2">
          {categorySupportingPoints.map((point) => (
            <div key={point.title} className="flex items-start gap-3.5">
              <Icon
                name={point.icon}
                className="text-muted-foreground mt-0.5 size-4 shrink-0"
              />
              <div>
                <p className="text-foreground text-sm font-semibold">
                  {point.title}
                </p>
                <p className="text-muted-foreground mt-0.5 text-sm">
                  {point.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
