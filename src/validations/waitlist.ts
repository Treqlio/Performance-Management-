import { z } from "./zod";

export const waitlistSchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters)."),
  email: z
    .string()
    .trim()
    .min(1, "Enter your work email address.")
    .pipe(z.email("Enter a valid email address.")),
  role: z.string().min(1, "Select your role."),
  companySize: z.string().min(1, "Select your company size."),
  currentMethod: z.string().min(1, "Select how you currently manage KPIs."),
  company: z.string().trim(),
  biggestChallenge: z.string(),
  biggestChallengeOther: z
    .string()
    .trim()
    .max(200, "Keep this under 200 characters."),
  // Three separate confirmations, never pre-ticked.
  ageConfirmed: z
    .boolean()
    .refine((value) => value, "Confirm that you are 18 or older to register."),
  termsAccepted: z
    .boolean()
    .refine((value) => value, "Accept the Terms of Service to register."),
  privacyAcknowledged: z
    .boolean()
    .refine((value) => value, "Confirm that you have read the Privacy Policy."),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;
