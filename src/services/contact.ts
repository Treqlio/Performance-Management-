import type { ContactInput } from "@/validations/contact";

export class ContactSubmissionError extends Error {}

/**
 * Submits a contact inquiry. No backend exists yet — see the equivalent
 * note in src/services/waitlist.ts for the intended swap to a real
 * `/api/contact` route once it exists.
 */
export async function submitContactRequest(input: ContactInput): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  void input;
}
