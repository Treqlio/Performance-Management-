import { z } from "./zod";

export const adminConfigSchema = z.object({
  publicStatsEnabled: z.boolean(),
  publicStatsTitle: z.string().max(200),
  publicStatsDescription: z.string().max(500),
});

export type AdminConfigInput = z.infer<typeof adminConfigSchema>;
