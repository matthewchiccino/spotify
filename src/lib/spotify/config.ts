/** Spotify OAuth + API endpoints (Authorization Code flow, secret stays on server). */

// Spotify requires exact redirect_uri match, including hostname (localhost vs 127.0.0.1).

export const SPOTIFY_AUTH_URL = "https://accounts.spotify.com/authorize";
export const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
export const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

/** Space-separated scopes for /authorize */
export const SPOTIFY_SCOPES = ["user-read-email", "user-top-read"].join(" ");

export function getSpotifyEnv(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing env: SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI",
    );
  }
  return { clientId, clientSecret, redirectUri };
}
