import type { Env } from "./env";
import { getGoogleAccessToken } from "./google-auth";

const API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

function quoteSheetName(sheetName: string): string {
  return sheetName.includes(" ") ? `'${sheetName}'` : sheetName;
}

async function sheetsFetch(
  env: Env,
  path: string,
  init?: RequestInit
): Promise<Response> {
  const token = await getGoogleAccessToken(env);
  const response = await fetch(`${API_BASE}/${env.GOOGLE_SHEET_ID}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(
      `Sheets API ${init?.method ?? "GET"} ${path} failed (${response.status}): ${await response.text()}`
    );
  }
  return response;
}

/** Appends one or more rows to the end of a tab in a single API call. */
export async function appendRows(
  env: Env,
  sheetName: string,
  rows: (string | number)[][]
): Promise<void> {
  if (rows.length === 0) return;
  const range = `${quoteSheetName(sheetName)}!A1`;
  await sheetsFetch(
    env,
    `/values/${encodeURIComponent(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: JSON.stringify({ values: rows }) }
  );
}

/** Reads a range (e.g. "A2:Z1000") from a tab. Returns [] if the range is empty. */
export async function getRange(
  env: Env,
  sheetName: string,
  a1Range: string
): Promise<string[][]> {
  const range = `${quoteSheetName(sheetName)}!${a1Range}`;
  const response = await sheetsFetch(env, `/values/${encodeURIComponent(range)}`);
  const body = (await response.json()) as { values?: string[][] };
  return body.values ?? [];
}

/** Overwrites a specific range (e.g. a single row) in place. */
export async function updateRange(
  env: Env,
  sheetName: string,
  a1Range: string,
  rows: (string | number)[][]
): Promise<void> {
  const range = `${quoteSheetName(sheetName)}!${a1Range}`;
  await sheetsFetch(
    env,
    `/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    { method: "PUT", body: JSON.stringify({ values: rows }) }
  );
}

/**
 * Finds the 1-indexed row number (within the full sheet, not the A2:A
 * range) of the first row whose column A matches `value`, by reading just
 * that column. Returns null if not found — used so Daily Summary can
 * overwrite an existing date's row instead of appending a duplicate.
 */
export async function findRowIndexByFirstColumn(
  env: Env,
  sheetName: string,
  value: string
): Promise<number | null> {
  const column = await getRange(env, sheetName, "A2:A100000");
  const offset = column.findIndex((row) => row[0] === value);
  return offset === -1 ? null : offset + 2; // +2: 1-indexed, plus header row
}
