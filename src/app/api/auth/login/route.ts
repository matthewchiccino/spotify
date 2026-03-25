import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getSpotifyEnv, SPOTIFY_AUTH_URL, SPOTIFY_SCOPES } from "@/lib/spotify/config";
import { COOKIE, tokenCookieOptions } from "@/lib/spotify/cookies";

/**
 * Starts Spotify OAuth: redirects the browser to Spotify's authorize URL.
 * Sets a short-lived state cookie for CSRF protection (verified in /api/auth/callback/spotify).
 */
export async function GET() {
  let env;
  try {
    env = getSpotifyEnv();
  } catch {
    return NextResponse.json(
      { error: "Server missing Spotify configuration" },
      { status: 500 },
    );
  }

  const state = randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env.clientId,
    scope: SPOTIFY_SCOPES,
    redirect_uri: env.redirectUri,
    state,
  });
  const url = `${SPOTIFY_AUTH_URL}?${params.toString()}`;
  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE.OAUTH_STATE, state, tokenCookieOptions(600));
  return res;
}
