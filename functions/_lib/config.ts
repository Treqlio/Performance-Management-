import type { Env } from "./env";
import { appendRows, findRowIndexByFirstColumn, getRange, updateRange } from "./sheets";
import { CONFIGURATION_KEYS, SHEET_NAMES } from "./sheets-schema";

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

export async function readConfig(env: Env): Promise<ConfigValues> {
  const rows = await getRange(env, SHEET_NAMES.configuration, "A2:B200");
  const map = new Map(rows.map((row) => [row[0], row[1]]));

  return {
    analyticsDashboardEnabled:
      (map.get(CONFIGURATION_KEYS.analyticsDashboardEnabled) ?? "TRUE") === "TRUE",
    publicStatsEnabled: (map.get(CONFIGURATION_KEYS.publicStatsEnabled) ?? "FALSE") === "TRUE",
    publicStatsTitle: map.get(CONFIGURATION_KEYS.publicStatsTitle) || DEFAULTS.publicStatsTitle,
    publicStatsDescription:
      map.get(CONFIGURATION_KEYS.publicStatsDescription) || DEFAULTS.publicStatsDescription,
  };
}

async function writeConfigKey(env: Env, key: string, value: string): Promise<void> {
  const rowIndex = await findRowIndexByFirstColumn(env, SHEET_NAMES.configuration, key);
  if (rowIndex) {
    await updateRange(env, SHEET_NAMES.configuration, `A${rowIndex}:B${rowIndex}`, [[key, value]]);
  } else {
    await appendRows(env, SHEET_NAMES.configuration, [[key, value]]);
  }
}

export async function writeConfig(
  env: Env,
  values: Pick<ConfigValues, "publicStatsEnabled" | "publicStatsTitle" | "publicStatsDescription">
): Promise<void> {
  await writeConfigKey(
    env,
    CONFIGURATION_KEYS.publicStatsEnabled,
    values.publicStatsEnabled ? "TRUE" : "FALSE"
  );
  await writeConfigKey(env, CONFIGURATION_KEYS.publicStatsTitle, values.publicStatsTitle);
  await writeConfigKey(
    env,
    CONFIGURATION_KEYS.publicStatsDescription,
    values.publicStatsDescription
  );
}
