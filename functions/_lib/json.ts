export function jsonResponse(data: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
}

interface ErrorResponseOptions {
  /** Sets a Retry-After header (seconds) and signals to client retry
   * logic that this isn't a normal transient blip worth hammering
   * again soon — see src/utils/retry-backoff.ts's callers. */
  retryAfterSeconds?: number;
  /** Surfaced in the JSON body for diagnostics/client logic; never
   * reveals which underlying KV operation or key was involved. */
  quotaExhausted?: boolean;
}

export function errorResponse(
  message: string,
  status = 400,
  options?: ErrorResponseOptions
): Response {
  const body: { error: string; quotaExhausted?: boolean } = { error: message };
  if (options?.quotaExhausted !== undefined) body.quotaExhausted = options.quotaExhausted;

  const headers: Record<string, string> = {};
  if (options?.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(options.retryAfterSeconds);
  }

  return jsonResponse(body, { status, headers });
}
