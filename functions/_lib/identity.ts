const IST_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

/** Formats a Date (default: now) as "YYYY-MM-DD HH:mm:ss" in IST. */
export function formatIst(date: Date = new Date()): string {
  const parts = IST_FORMATTER.formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

/** Returns the current IST calendar date as "YYYY-MM-DD" — used as the
 * Daily Summary row key, so a visit just after midnight IST lands on the
 * correct day regardless of the server's own clock/timezone. */
export function istDateKey(date: Date = new Date()): string {
  return formatIst(date).slice(0, 10);
}

export function getRequestIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "unknown";
}

export interface GeoInfo {
  country: string;
  city: string;
}

/** Cloudflare attaches geo data to every request for free — no third-party
 * lookup needed. City is omitted (not "reliably available") outside areas
 * Cloudflare has confident city-level data for. */
export function getGeoInfo(request: Request): GeoInfo {
  const cf = (request as Request & { cf?: IncomingRequestCfProperties }).cf;
  return {
    country: typeof cf?.country === "string" ? cf.country : "",
    city: typeof cf?.city === "string" ? cf.city : "",
  };
}

export type DeviceCategory = "desktop" | "mobile" | "tablet";

export interface UserAgentInfo {
  deviceCategory: DeviceCategory;
  browser: string;
  os: string;
}

/**
 * Minimal, dependency-free User-Agent parser — approximate by design (good
 * enough for "device category / browser / OS" breakdown charts, not meant
 * to be exact). Order matters: more specific patterns are checked first.
 */
export function parseUserAgent(userAgent: string | null): UserAgentInfo {
  const ua = userAgent ?? "";

  let deviceCategory: DeviceCategory = "desktop";
  if (/iPad|Tablet(?!.*Mobile)/i.test(ua)) deviceCategory = "tablet";
  else if (/Mobi|Android(?=.*Mobile)|iPhone|iPod/i.test(ua)) deviceCategory = "mobile";

  let browser = "Other";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/CriOS/i.test(ua)) browser = "Chrome";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && /Version\//i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { deviceCategory, browser, os };
}
