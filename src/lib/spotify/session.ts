import { cookies } from "next/headers";
import { COOKIE } from "./cookies";

/**
 * Read-only session check safe for Server Components (no cookie writes).
 * Returns true when an access token or refresh token cookie exists.
 * Actual token refresh happens lazily inside Route Handlers (spotifyGet).
 */
export async function hasSpotifySession(): Promise<boolean> {
  const cookieStore = await cookies();
  const access = cookieStore.get(COOKIE.ACCESS)?.value;
  const refresh = cookieStore.get(COOKIE.REFRESH)?.value;
  return !!(access || refresh);
}
