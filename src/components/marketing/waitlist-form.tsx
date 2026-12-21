import * as React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAsyncFormStatus } from "@/hooks";
import { waitlistSchema, type WaitlistInput } from "@/validations/waitlist";
import {
  submitWaitlistRequest,
  WaitlistSubmissionError,
} from "@/services/waitlist";
import { waitlistForm } from "@/content/waitlist";
import { trackEvent } from "@/utils/analytics";
import { cn } from "@/utils";

type FieldErrors = Partial<Record<keyof WaitlistInput, string>>;

const initialValues: WaitlistInput = {
  name: "",
  email: "",
  role: "",
  companySize: "",
  currentMethod: "",
  company: "",
  biggestChallenge: "",
  biggestChallengeOther: "",
  ageConfirmed: false,
  termsAccepted: false,
  privacyAcknowledged: false,
};

// Shared field styling — the form sits on the CTA section's dark teal-900
// background, so inputs get an explicit dark treatment rather than the
// semantic --color-input tokens (which assume a light surface). Fully
// transparent fill (no boxed teal-950 panel per field) and a lighter
// border so the fields read as part of the dark surface rather than a
// stack of form-template input boxes.
const fieldClassName =
  "border-teal-700/50 bg-transparent text-white placeholder:text-teal-300/70 focus-visible:ring-teal-300/70 focus-visible:border-teal-400";
const selectClassName = cn(
  "flex h-10 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-sm transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
  fieldClassName
);
// `sm:min-h-[1.75rem] sm:flex sm:items-end` reserves room for a label that
// wraps to two lines (e.g. "What's your biggest challenge with KPI
// management?") and bottom-aligns shorter one-line labels within that same
// height, so paired fields in a sm:grid-cols-2 row keep their inputs level
// with each other regardless of how much any one label wraps.
const labelClassName = "text-teal-100 sm:flex sm:min-h-[1.75rem] sm:items-end";

function FieldError({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-sm text-danger-300">
      <AlertCircle className="size-3.5 shrink-0" />
      {children}
    </p>
  );
}

/** One required confirmation: a native checkbox, never ticked in advance. */
function Confirmation({
  id,
  checked,
  disabled,
  error,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  disabled: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 size-5 shrink-0 rounded-sm accent-teal-400 focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none"
        />
        <label htmlFor={id} className="text-left text-sm text-teal-100">
          {children}
        </label>
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

function DocumentLink({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="rounded-sm font-medium text-white underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none"
    >
      {label}
      <span className="sr-only"> {waitlistForm.confirmations.newTab}</span>
    </a>
  );
}

export function WaitlistForm() {
  const [values, setValues] = React.useState<WaitlistInput>(initialValues);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const { status, errorMessage, run, reset, isSubmitting, isSuccess } =
    useAsyncFormStatus();
  const hasStarted = React.useRef(false);
  // Set alongside a successful submission that turned out to already be
  // registered — overrides the default success copy below with the
  // server's "already on the list" message instead. Reset whenever the
  // visitor starts a fresh submission.
  const [duplicateMessage, setDuplicateMessage] = React.useState<string | null>(
    null
  );

  function updateField<K extends keyof WaitlistInput>(
    key: K,
    value: WaitlistInput[K]
  ) {
    if (!hasStarted.current) {
      hasStarted.current = true;
      trackEvent("early_access_form_start");
    }
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    trackEvent("early_access_signup_submit");

    const result = waitlistSchema.safeParse(values);
    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof WaitlistInput;
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      trackEvent("form_submit_error", { reason: "validation" });
      return;
    }
    setFieldErrors({});

    // Only a genuinely NEW lead — per the authoritative backend response,
    // never inferred client-side — counts toward generate_lead. A duplicate
    // email is still a successful, correctly-handled submission; it just
    // isn't a second conversion.
    let isNewLead = false;
    setDuplicateMessage(null);
    await run(async () => {
      try {
        const submission = await submitWaitlistRequest(result.data);
        if (submission.duplicate && submission.message) {
          setDuplicateMessage(submission.message);
        }
        isNewLead = !submission.duplicate;
      } catch (error) {
        trackEvent("form_submit_error", {
          reason:
            error instanceof WaitlistSubmissionError ? error.reason : "network",
        });
        throw error;
      }
    });

    if (isNewLead) {
      trackEvent("early_access_signup_success");
      trackEvent("form_submit_success");
    }
  }

  if (isSuccess) {
    return (
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
        className="flex w-full flex-col items-center gap-3 rounded-[var(--radius-lg)] border border-teal-700 bg-teal-800/60 p-8 text-center"
      >
        <CheckCircle2 className="size-8 text-teal-200" />
        <p className="font-medium text-white">
          {duplicateMessage
            ? "You're already on the list."
            : waitlistForm.successTitle}
        </p>
        <p className="text-sm text-teal-100">
          {duplicateMessage ?? waitlistForm.successDescription}
        </p>
        <button
          type="button"
          onClick={() => {
            setValues(initialValues);
            setDuplicateMessage(null);
            reset();
          }}
          className="mt-1 rounded-sm text-sm font-medium text-teal-200 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none"
        >
          {waitlistForm.resetLabel}
        </button>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      // Clarity already hides what's typed; this also hides the choices made
      // and any error text, whatever the project's masking setting.
      data-clarity-mask="true"
      className="flex w-full flex-col gap-6"
      aria-describedby={status === "error" ? "waitlist-form-error" : undefined}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="waitlist-name" className={labelClassName}>
            {waitlistForm.fields.name.label}
          </Label>
          <Input
            id="waitlist-name"
            autoComplete="name"
            placeholder={waitlistForm.fields.name.placeholder}
            value={values.name}
            disabled={isSubmitting}
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={
              fieldErrors.name ? "waitlist-name-error" : undefined
            }
            onChange={(event) => updateField("name", event.target.value)}
            className={fieldClassName}
          />
          {fieldErrors.name && (
            <FieldError id="waitlist-name-error">{fieldErrors.name}</FieldError>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="waitlist-email" className={labelClassName}>
            {waitlistForm.fields.email.label}
          </Label>
          <Input
            id="waitlist-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={waitlistForm.fields.email.placeholder}
            value={values.email}
            disabled={isSubmitting}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={
              fieldErrors.email ? "waitlist-email-error" : undefined
            }
            onChange={(event) => updateField("email", event.target.value)}
            className={fieldClassName}
          />
          {fieldErrors.email && (
            <FieldError id="waitlist-email-error">
              {fieldErrors.email}
            </FieldError>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="waitlist-role" className={labelClassName}>
            {waitlistForm.fields.role.label}
          </Label>
          <select
            id="waitlist-role"
            value={values.role}
            disabled={isSubmitting}
            aria-invalid={fieldErrors.role ? true : undefined}
            aria-describedby={
              fieldErrors.role ? "waitlist-role-error" : undefined
            }
            onChange={(event) => {
              updateField("role", event.target.value);
              trackEvent("role_select", { role: event.target.value });
            }}
            className={selectClassName}
          >
            <option value="" disabled className="text-neutral-900">
              {waitlistForm.fields.role.placeholder}
            </option>
            {waitlistForm.fields.role.options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="text-neutral-900"
              >
                {option.label}
              </option>
            ))}
          </select>
          {fieldErrors.role && (
            <FieldError id="waitlist-role-error">{fieldErrors.role}</FieldError>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="waitlist-company-size" className={labelClassName}>
            {waitlistForm.fields.companySize.label}
          </Label>
          <select
            id="waitlist-company-size"
            value={values.companySize}
            disabled={isSubmitting}
            aria-invalid={fieldErrors.companySize ? true : undefined}
            aria-describedby={
              fieldErrors.companySize
                ? "waitlist-company-size-error"
                : undefined
            }
            onChange={(event) => {
              updateField("companySize", event.target.value);
              trackEvent("company_size_select", {
                companySize: event.target.value,
              });
            }}
            className={selectClassName}
          >
            <option value="" disabled className="text-neutral-900">
              {waitlistForm.fields.companySize.placeholder}
            </option>
            {waitlistForm.fields.companySize.options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="text-neutral-900"
              >
                {option.label}
              </option>
            ))}
          </select>
          {fieldErrors.companySize && (
            <FieldError id="waitlist-company-size-error">
              {fieldErrors.companySize}
            </FieldError>
          )}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="waitlist-current-method" className={labelClassName}>
            {waitlistForm.fields.currentMethod.label}
          </Label>
          <select
            id="waitlist-current-method"
            value={values.currentMethod}
            disabled={isSubmitting}
            aria-invalid={fieldErrors.currentMethod ? true : undefined}
            aria-describedby={
              fieldErrors.currentMethod
                ? "waitlist-current-method-error"
                : undefined
            }
            onChange={(event) => {
              updateField("currentMethod", event.target.value);
              trackEvent("kpi_method_select", {
                method: event.target.value,
              });
            }}
            className={selectClassName}
          >
            <option value="" disabled className="text-neutral-900">
              {waitlistForm.fields.currentMethod.placeholder}
            </option>
            {waitlistForm.fields.currentMethod.options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="text-neutral-900"
              >
                {option.label}
              </option>
            ))}
          </select>
          {fieldErrors.currentMethod && (
            <FieldError id="waitlist-current-method-error">
              {fieldErrors.currentMethod}
            </FieldError>
          )}
        </div>
      </div>

      {/* Optional section — visually separated so the required fields above
          read as the whole ask, and these feel like a bonus, not a wall. */}
      <div className="border-t border-teal-800 pt-5">
        <p className="text-xs font-medium text-teal-300">
          {waitlistForm.optionalSectionLabel}
        </p>

        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="waitlist-company" className={labelClassName}>
              {waitlistForm.fields.company.label}
            </Label>
            <Input
              id="waitlist-company"
              autoComplete="organization"
              placeholder={waitlistForm.fields.company.placeholder}
              value={values.company}
              disabled={isSubmitting}
              onChange={(event) => updateField("company", event.target.value)}
              className={fieldClassName}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="waitlist-challenge" className={labelClassName}>
              {waitlistForm.fields.biggestChallenge.label}
            </Label>
            <select
              id="waitlist-challenge"
              value={values.biggestChallenge}
              disabled={isSubmitting}
              onChange={(event) => {
                updateField("biggestChallenge", event.target.value);
                trackEvent("challenge_select", {
                  challenge: event.target.value,
                });
              }}
              className={selectClassName}
            >
              <option value="" className="text-neutral-900">
                {waitlistForm.fields.biggestChallenge.placeholder}
              </option>
              {waitlistForm.fields.biggestChallenge.options.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  className="text-neutral-900"
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {values.biggestChallenge === "other" && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label
                htmlFor="waitlist-challenge-other"
                className={labelClassName}
              >
                Tell us more
              </Label>
              <Input
                id="waitlist-challenge-other"
                placeholder={
                  waitlistForm.fields.biggestChallenge.otherPlaceholder
                }
                value={values.biggestChallengeOther}
                disabled={isSubmitting}
                aria-invalid={
                  fieldErrors.biggestChallengeOther ? true : undefined
                }
                aria-describedby={
                  fieldErrors.biggestChallengeOther
                    ? "waitlist-challenge-other-error"
                    : undefined
                }
                onChange={(event) =>
                  updateField("biggestChallengeOther", event.target.value)
                }
                className={fieldClassName}
              />
              {fieldErrors.biggestChallengeOther && (
                <FieldError id="waitlist-challenge-other-error">
                  {fieldErrors.biggestChallengeOther}
                </FieldError>
              )}
            </div>
          )}
        </div>
      </div>

      <fieldset className="flex flex-col gap-3 border-t border-teal-800 pt-5">
        <legend className="sr-only">{waitlistForm.confirmations.legend}</legend>
        <Confirmation
          id="waitlist-age"
          checked={values.ageConfirmed}
          disabled={isSubmitting}
          error={fieldErrors.ageConfirmed}
          onChange={(checked) => updateField("ageConfirmed", checked)}
        >
          {waitlistForm.confirmations.age}
        </Confirmation>
        <Confirmation
          id="waitlist-terms"
          checked={values.termsAccepted}
          disabled={isSubmitting}
          error={fieldErrors.termsAccepted}
          onChange={(checked) => updateField("termsAccepted", checked)}
        >
          {waitlistForm.confirmations.terms.before}
          <DocumentLink {...waitlistForm.confirmations.terms.link} />.
        </Confirmation>
        <Confirmation
          id="waitlist-privacy"
          checked={values.privacyAcknowledged}
          disabled={isSubmitting}
          error={fieldErrors.privacyAcknowledged}
          onChange={(checked) => updateField("privacyAcknowledged", checked)}
        >
          {waitlistForm.confirmations.privacy.before}
          <DocumentLink {...waitlistForm.confirmations.privacy.link} />.
        </Confirmation>
      </fieldset>

      <div aria-live="polite">
        {status === "error" && (
          <p
            id="waitlist-form-error"
            role="alert"
            className="flex items-center gap-1.5 text-sm text-danger-300"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            {errorMessage}
          </p>
        )}
      </div>

      {/* `self-center`, not `self-start` — the form is `flex-col` with no
          `items-*` set, so `self-start` pinned the button to the left edge
          of the full-width form, reading as "attached to the left column"
          instead of belonging to the form as a whole. Full width on
          mobile for a comfortable tap target; auto-width and centered
          once the form is wide enough to read as one block.

          White, not the default primary: the form sits on a dark teal
          section, where a teal button all but disappears (1.7:1). */}
      <Button
        type="submit"
        disabled={isSubmitting}
        size="lg"
        className="w-full self-center bg-neutral-0 text-teal-900 hover:bg-teal-100 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {waitlistForm.submittingLabel}
          </>
        ) : (
          waitlistForm.submitLabel
        )}
      </Button>
    </form>
  );
}
