/** HttpOnly cookie names — tokens never exposed to client JS */
export const COOKIE = {
  ACCESS: "sp_access_token",
  REFRESH: "sp_refresh_token",
  EXPIRES_AT: "sp_expires_at",
  OAUTH_STATE: "sp_oauth_state",
} as const;

const isProd = process.env.NODE_ENV === "production";

export function tokenCookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    ...(maxAgeSeconds != null ? { maxAge: maxAgeSeconds } : {}),
  };
}
