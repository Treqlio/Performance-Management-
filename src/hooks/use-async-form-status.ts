import * as React from "react";

export type FormStatus = "idle" | "submitting" | "success" | "error";

/**
 * Shared submit-status machine for one-off forms that don't need a full
 * form library (react-hook-form) — waitlist, contact, anything that's a
 * handful of fields with a single async submit action. Keeps the
 * loading/success/error state machine identical across every form instead
 * of each component re-inventing it.
 */
export function useAsyncFormStatus() {
  const [status, setStatus] = React.useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const run = React.useCallback(async (action: () => Promise<void>) => {
    setStatus("submitting");
    setErrorMessage(null);
    try {
      await action();
      setStatus("success");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
      setStatus("error");
    }
  }, []);

  const reset = React.useCallback(() => {
    setStatus("idle");
    setErrorMessage(null);
  }, []);

  return {
    status,
    errorMessage,
    run,
    reset,
    isSubmitting: status === "submitting",
    isSuccess: status === "success",
    isError: status === "error",
  };
}
