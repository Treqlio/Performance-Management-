import { MarketingLayout } from "@/components/layout/marketing-layout";
import { aboutContent } from "@/content/about";

function AboutPage() {
  return (
    <MarketingLayout>
      <div className="mx-auto max-w-3xl px-[var(--spacing-gutter)] py-[var(--spacing-section)] lg:px-[var(--spacing-gutter-lg)]">
        <p className="text-primary text-sm font-medium">{aboutContent.eyebrow}</p>
        <h1 className="text-foreground mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
          {aboutContent.title}
        </h1>
        <p className="text-muted-foreground mt-5 text-lg">{aboutContent.intro}</p>

        <div className="mt-12 grid gap-8 sm:grid-cols-2">
          <div>
            <h2 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
              {aboutContent.mission.title}
            </h2>
            <p className="text-foreground mt-2">{aboutContent.mission.body}</p>
          </div>
          <div>
            <h2 className="text-muted-foreground text-sm font-semibold uppercase tracking-wide">
              {aboutContent.vision.title}
            </h2>
            <p className="text-foreground mt-2">{aboutContent.vision.body}</p>
          </div>
        </div>

        <div className="mt-16">
          <h2 className="text-foreground text-xl font-semibold">
            {aboutContent.principles.title}
          </h2>
          <dl className="mt-6 flex flex-col gap-6">
            {aboutContent.principles.items.map((item) => (
              <div key={item.title} className="border-primary/30 border-l-2 pl-4">
                <dt className="text-foreground font-medium">{item.title}</dt>
                <dd className="text-muted-foreground mt-1 text-sm">
                  {item.description}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="border-border bg-muted/40 mt-16 rounded-[var(--radius-lg)] border p-6">
          <h2 className="text-foreground text-lg font-semibold">
            {aboutContent.closing.title}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            {aboutContent.closing.body}
          </p>
        </div>
      </div>
    </MarketingLayout>
  );
}

export default AboutPage;
