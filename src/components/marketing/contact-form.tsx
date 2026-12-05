import * as React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAsyncFormStatus } from "@/hooks";
import { contactSchema, type ContactInput } from "@/validations/contact";
import { submitContactRequest } from "@/services/contact";
import { contactForm } from "@/content/contact";

type FieldErrors = Partial<Record<keyof ContactInput, string>>;

const initialValues: ContactInput = { name: "", email: "", message: "" };

export function ContactForm() {
  const [values, setValues] = React.useState<ContactInput>(initialValues);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const { status, errorMessage, run, reset, isSubmitting, isSuccess } =
    useAsyncFormStatus();

  function updateField<K extends keyof ContactInput>(
    key: K,
    value: ContactInput[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = contactSchema.safeParse(values);
    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof ContactInput;
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    await run(() => submitContactRequest(result.data));
  }

  if (isSuccess) {
    return (
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
        className="border-border bg-card shadow-card flex flex-col items-center gap-3 rounded-[var(--radius-lg)] border p-8 text-center"
      >
        <CheckCircle2 className="size-8 text-[var(--color-success-500)]" />
        <p className="text-foreground font-medium">
          {contactForm.successTitle}
        </p>
        <p className="text-muted-foreground text-sm">
          {contactForm.successDescription}
        </p>
        <button
          type="button"
          onClick={() => {
            setValues(initialValues);
            reset();
          }}
          className="text-primary focus-visible:ring-ring mt-1 rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2"
        >
          {contactForm.resetLabel}
        </button>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="contact-name">{contactForm.nameLabel}</Label>
        <Input
          id="contact-name"
          autoComplete="name"
          placeholder={contactForm.namePlaceholder}
          value={values.name}
          disabled={isSubmitting}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
          onChange={(event) => updateField("name", event.target.value)}
        />
        {fieldErrors.name && (
          <p
            id="contact-name-error"
            className="text-destructive flex items-center gap-1.5 text-sm"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="contact-email">{contactForm.emailLabel}</Label>
        <Input
          id="contact-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={contactForm.emailPlaceholder}
          value={values.email}
          disabled={isSubmitting}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={
            fieldErrors.email ? "contact-email-error" : undefined
          }
          onChange={(event) => updateField("email", event.target.value)}
        />
        {fieldErrors.email && (
          <p
            id="contact-email-error"
            className="text-destructive flex items-center gap-1.5 text-sm"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="contact-message">{contactForm.messageLabel}</Label>
        <Textarea
          id="contact-message"
          rows={5}
          placeholder={contactForm.messagePlaceholder}
          value={values.message}
          disabled={isSubmitting}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={
            fieldErrors.message ? "contact-message-error" : undefined
          }
          onChange={(event) => updateField("message", event.target.value)}
        />
        {fieldErrors.message && (
          <p
            id="contact-message-error"
            className="text-destructive flex items-center gap-1.5 text-sm"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            {fieldErrors.message}
          </p>
        )}
      </div>

      <div aria-live="polite">
        {status === "error" && (
          <p
            role="alert"
            className="text-destructive flex items-center gap-1.5 text-sm"
          >
            <AlertCircle className="size-3.5 shrink-0" />
            {errorMessage}
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        size="lg"
        className="self-start"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {contactForm.submittingLabel}
          </>
        ) : (
          contactForm.submitLabel
        )}
      </Button>
    </form>
  );
}
