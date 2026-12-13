import type { Env } from "./env";
import { getDb } from "./db";

export interface ConfigValues {
  analyticsDashboardEnabled: boolean;
  publicStatsEnabled: boolean;
  publicStatsTitle: string;
  publicStatsDescription: string;
}

const DEFAULTS: ConfigValues = {
  analyticsDashboardEnabled: true,
  publicStatsEnabled: false,
  publicStatsTitle: "Early access, by the numbers",
  publicStatsDescription: "A few real milestones from people joining Treqlio's early access list.",
};

const KEYS = {
  analyticsDashboardEnabled: "analyticsDashboardEnabled",
  publicStatsEnabled: "publicStatsEnabled",
  publicStatsTitle: "publicStatsTitle",
  publicStatsDescription: "publicStatsDescription",
} as const;

/** Reads directly from D1 on every call — no caching layer, per the
 * explicit requirement to avoid introducing another mandatory external
 * cache for configuration. */
export async function readConfig(env: Env): Promise<ConfigValues> {
  const result = await getDb(env)
    .prepare(`SELECT key, value FROM admin_config`)
    .all<{ key: string; value: string }>();
  const map = new Map(result.results.map((row) => [row.key, row.value]));

  return {
    analyticsDashboardEnabled: (map.get(KEYS.analyticsDashboardEnabled) ?? "TRUE") === "TRUE",
    publicStatsEnabled: (map.get(KEYS.publicStatsEnabled) ?? "FALSE") === "TRUE",
    publicStatsTitle: map.get(KEYS.publicStatsTitle) || DEFAULTS.publicStatsTitle,
    publicStatsDescription:
      map.get(KEYS.publicStatsDescription) || DEFAULTS.publicStatsDescription,
  };
}

export async function writeConfig(
  env: Env,
  values: Pick<ConfigValues, "publicStatsEnabled" | "publicStatsTitle" | "publicStatsDescription">
): Promise<void> {
  const db = getDb(env);
  const upsert = (key: string, value: string) =>
    db
      .prepare(
        `INSERT INTO admin_config (key, value) VALUES (?1, ?2)
         ON CONFLICT (key) DO UPDATE SET value = ?2`
      )
      .bind(key, value);

  await db.batch([
    upsert(KEYS.publicStatsEnabled, values.publicStatsEnabled ? "TRUE" : "FALSE"),
    upsert(KEYS.publicStatsTitle, values.publicStatsTitle),
    upsert(KEYS.publicStatsDescription, values.publicStatsDescription),
  ]);
}
