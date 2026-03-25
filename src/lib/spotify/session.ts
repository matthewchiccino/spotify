import { getValidAccessToken } from "./server";

/** True when httpOnly cookies yield a usable access token (or refresh succeeds). */
export async function hasSpotifySession(): Promise<boolean> {
  const token = await getValidAccessToken();
  return token !== null;
}
