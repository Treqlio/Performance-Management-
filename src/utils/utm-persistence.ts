import { hasConsent } from "./consent";

const UTM_STORAGE_KEY = "treqlio_utm";
const UTM_PARAM_NAMES = [
  "source",
  "medium",
  "campaign",
  "term",
  "content",
] as const;

export interface UtmParams {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

function readFromCurrentUrl(): UtmParams | null {
  const params = new URLSearchParams(window.location.search);
  const result: UtmParams = {};
  let found = false;
  for (const name of UTM_PARAM_NAMES) {
    const value = params.get(`utm_${name}`);
    if (value) {
      result[name] = value;
      found = true;
    }
  }
  return found ? result : null;
}

/**
 * UTM params only appear on the URL a visitor first lands on — internal
 * navigation to /contact/, /about/, etc. won't have them. Capture once per
 * session into sessionStorage and reuse from there on every later call, so
 * attribution survives the rest of the visit. Without analytics consent,
 * nothing is read or stored.
 */
export function getUtmParams(): UtmParams {
  if (!hasConsent("analytics")) return {};
  try {
    const fromUrl = readFromCurrentUrl();
    if (fromUrl) {
      sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
    const stored = sessionStorage.getItem(UTM_STORAGE_KEY);
    return stored ? (JSON.parse(stored) as UtmParams) : {};
  } catch {
    return {};
  }
}

export function clearUtmParams(): void {
  try {
    sessionStorage.removeItem(UTM_STORAGE_KEY);
  } catch {
    // Storage blocked: nothing was stored.
  }
}
