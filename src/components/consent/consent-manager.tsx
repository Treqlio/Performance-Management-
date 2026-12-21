import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  consentBanner,
  consentOptions,
  consentSettings,
} from "@/content/consent";
import {
  getConsent,
  saveConsent,
  subscribeToConsent,
  type ConsentCategory,
} from "@/utils/consent";
import { cn } from "@/utils";

const OPEN_EVENT = "treqlio:open-privacy-settings";

const ALL = { analytics: true, replay: true };
const NONE = { analytics: false, replay: false };

/** Opens the privacy settings dialog. Lives in the footer of every page. */
export function PrivacySettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className={cn(
        "rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className
      )}
    >
      {consentSettings.title}
    </button>
  );
}

/**
 * The first-visit banner and the privacy settings dialog. Renders nothing in
 * the prerendered HTML (the server can't know the visitor's choice), then
 * appears over the page, so it never shifts the layout.
 */
export function ConsentManager() {
  // undefined while prerendering and hydrating, null when no choice is saved.
  const consent = React.useSyncExternalStore(
    subscribeToConsent,
    getConsent,
    () => undefined
  );
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = React.useState(NONE);
  const showBanner = consent === null;

  React.useEffect(() => {
    const open = () => {
      const saved = getConsent();
      // Optional tools start unticked: never pre-selected.
      setDraft({
        analytics: saved?.analytics ?? false,
        replay: saved?.replay ?? false,
      });
      dialogRef.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  function choose(choice: Record<ConsentCategory, boolean>) {
    saveConsent(choice);
    dialogRef.current?.close();
  }

  if (consent === undefined) return null;

  return (
    <>
      {showBanner && (
        <section
          aria-label={consentBanner.title}
          className="fixed inset-x-0 bottom-0 z-[60] max-h-[70vh] overflow-y-auto border-t border-border bg-card shadow-lg"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-[var(--spacing-gutter)] py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-[var(--spacing-gutter-lg)]">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-foreground">
                {consentBanner.title}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {consentBanner.body}{" "}
                <a
                  href={consentBanner.policyLink.href}
                  className="rounded-sm text-primary underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {consentBanner.policyLink.label}
                </a>
              </p>
            </div>
            {/* Same style and size for all three: refusing must be as easy
                as accepting. */}
            <div className="grid shrink-0 gap-2 sm:grid-cols-3">
              <Button variant="outline" onClick={() => choose(ALL)}>
                {consentBanner.acceptAll}
              </Button>
              <Button variant="outline" onClick={() => choose(NONE)}>
                {consentBanner.rejectOptional}
              </Button>
              <Button
                variant="outline"
                aria-haspopup="dialog"
                onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
              >
                {consentBanner.manage}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Native <dialog>: focus trapping, Escape and the inert background
          come from the browser. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="privacy-settings-title"
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-black/50"
      >
        <h2 id="privacy-settings-title" className="text-xl font-semibold">
          {consentSettings.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {consentSettings.intro}
        </p>

        <div className="mt-5 divide-y divide-border border-y border-border">
          <PreferenceRow {...consentSettings.essential} checked disabled />
          {consentOptions.map((option) => (
            <PreferenceRow
              key={option.id}
              label={option.label}
              description={option.description}
              checked={draft[option.id]}
              onChange={(checked) =>
                setDraft((previous) => ({ ...previous, [option.id]: checked }))
              }
            />
          ))}
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          {consentSettings.note}
        </p>
        {consent && (
          <p className="mt-2 text-xs text-muted-foreground">
            {consentSettings.savedOn}{" "}
            <time dateTime={consent.timestamp}>
              {new Date(consent.timestamp).toLocaleString()}
            </time>
          </p>
        )}

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <Button variant="outline" onClick={() => choose(draft)}>
            {consentSettings.save}
          </Button>
          <Button variant="outline" onClick={() => choose(ALL)}>
            {consentBanner.acceptAll}
          </Button>
          <Button variant="outline" onClick={() => choose(NONE)}>
            {consentBanner.rejectOptional}
          </Button>
        </div>
        <Button
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => dialogRef.current?.close()}
        >
          {consentSettings.close}
        </Button>
      </dialog>
    </>
  );
}

function PreferenceRow({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const id = React.useId();
  return (
    <div className="flex items-start gap-3 py-4">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
        aria-describedby={`${id}-description`}
        className="mt-0.5 size-5 shrink-0 rounded-sm accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <p
          id={`${id}-description`}
          className="mt-1 text-sm text-muted-foreground"
        >
          {description}
        </p>
      </div>
    </div>
  );
}
