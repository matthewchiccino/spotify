const DEV_CANONICAL_ORIGIN = "http://127.0.0.1:3000";

function stripTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

/**
 * Canonical app base URL.
 * - Uses NEXT_PUBLIC_APP_URL when provided.
 * - Uses a fixed dev origin to avoid localhost vs 127 mismatches.
 * - Falls back to request origin in production if env var is unset.
 */
export function getAppBaseUrl(request?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return stripTrailingSlash(configured);

  if (process.env.NODE_ENV !== "production") {
    return DEV_CANONICAL_ORIGIN;
  }

  return request ? stripTrailingSlash(new URL(request.url).origin) : "";
}
