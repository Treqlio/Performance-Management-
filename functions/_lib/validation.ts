import { z } from "zod";

// Pages Functions are bundled separately from the Vite app (Wrangler's
// bundler doesn't read vite.config.ts's "@/*" alias), so this is a
// deliberate, documented duplicate of src/validations/waitlist.ts's
// `waitlistSchema` — keep the two in sync by hand if the form's fields
// ever change. The two *Version fields are added by
// src/services/waitlist.ts, not by the form.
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
  biggestChallengeOther: z.string().trim().max(200, "Keep this under 200 characters."),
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
  // Which versions of the documents the visitor was shown. Sent by the page
  // itself, so a cached older page still records the version it displayed.
  termsVersion: z.iso.date(),
  privacyVersion: z.iso.date(),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;

// Kept in sync by hand with apps-script/Code.gs's PERSONAL_EMAIL_DOMAINS —
// same reasoning as waitlistSchema above: the two runtimes can't share a
// module. This is the primary enforcement point (checked before Apps
// Script is ever called); Code.gs repeats the same check as a
// defense-in-depth backstop.
const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "yahoo.co.uk",
  "yahoo.co.jp",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.uk",
  "live.com",
  "live.co.uk",
  "msn.com",
  "rediffmail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "protonmail.com",
  "proton.me",
  "gmx.com",
  "gmx.net",
  "yandex.com",
  "yandex.ru",
  "mail.com",
]);

export function isPersonalEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop();
  return domain ? PERSONAL_EMAIL_DOMAINS.has(domain) : false;
}

// Bounds on the free-form "properties" bag so a client can't inflate a
// single event's size arbitrarily despite the 25-event batch cap below —
// part of preventing oversized requests from reaching Google Sheets.
const MAX_PROPERTY_ENTRIES = 20;
const MAX_PROPERTY_STRING_LENGTH = 500;

const analyticsPropertiesSchema = z
  .record(
    z.string().max(100),
    z.union([z.string().max(MAX_PROPERTY_STRING_LENGTH), z.number(), z.boolean()])
  )
  .refine((obj) => Object.keys(obj).length <= MAX_PROPERTY_ENTRIES, {
    message: `Too many event properties (max ${MAX_PROPERTY_ENTRIES}).`,
  });

const eventSchema = z.object({
  eventId: z.string().min(1).max(100),
  event: z.string().min(1).max(100),
  properties: analyticsPropertiesSchema.optional(),
  visitorId: z.string().min(1).max(100),
  sessionId: z.string().min(1).max(100),
  timestamp: z.string().min(1).max(40),
  page: z.object({
    url: z.string().max(2048),
    title: z.string().max(300),
    referrer: z.string().max(2048),
  }),
  utm: z
    .object({
      source: z.string().max(200).optional(),
      medium: z.string().max(200).optional(),
      campaign: z.string().max(200).optional(),
      term: z.string().max(200).optional(),
      content: z.string().max(200).optional(),
    })
    .optional(),
  isSynthetic: z.boolean().optional(),
});

export const eventsPayloadSchema = z.object({
  events: z.array(eventSchema).min(1).max(25),
});

export type EventPayload = z.infer<typeof eventSchema>;

export const loginSchema = z.object({
  username: z.string().min(1, "Enter your username."),
  password: z.string().min(1, "Enter your password."),
});

export const adminConfigSchema = z.object({
  publicStatsEnabled: z.boolean(),
  publicStatsTitle: z.string().max(200),
  publicStatsDescription: z.string().max(500),
});
