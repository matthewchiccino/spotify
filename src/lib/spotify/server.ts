import { cookies } from "next/headers";
import { getSpotifyEnv, SPOTIFY_API_BASE, SPOTIFY_TOKEN_URL } from "./config";
import { COOKIE, tokenCookieOptions } from "./cookies";

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

/** Basic auth header for token endpoint (client id + secret never leave the server). */
function basicAuthHeader(): string {
  const { clientId, clientSecret } = getSpotifyEnv();
  const raw = `${clientId}:${clientSecret}`;
  return `Basic ${Buffer.from(raw).toString("base64")}`;
}

/**
 * Exchanges refresh token for a new access token (Spotify token endpoint).
 * Updates httpOnly cookies when successful.
 */
async function refreshTokens(refreshToken: string): Promise<TokenResponse | null> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuthHeader(),
    },
    body,
  });
  if (!res.ok) return null;
  return res.json() as Promise<TokenResponse>;
}

function writeTokens(cookieStore: Awaited<ReturnType<typeof cookies>>, data: TokenResponse) {
  const expiresAt = Date.now() + data.expires_in * 1000;
  cookieStore.set(COOKIE.ACCESS, data.access_token, tokenCookieOptions(data.expires_in));
  if (data.refresh_token) {
    cookieStore.set(COOKIE.REFRESH, data.refresh_token, tokenCookieOptions(60 * 60 * 24 * 365));
  }
  cookieStore.set(COOKIE.EXPIRES_AT, String(expiresAt), tokenCookieOptions(data.expires_in));
}

/**
 * One refresh at a time. Parallel API calls were each calling refresh on 401 / near-expiry,
 * racing on the same refresh_token and causing many GET /artists/{id} requests to fail.
 */
let refreshInFlight: Promise<boolean> | null = null;

async function refreshSessionOnce(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async (): Promise<boolean> => {
    try {
      const cookieStore = await cookies();
      const refresh = cookieStore.get(COOKIE.REFRESH)?.value;
      if (!refresh) return false;
      const data = await refreshTokens(refresh);
      if (!data) return false;
      writeTokens(cookieStore, data);
      return true;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Returns a valid access token, refreshing via refresh_token if needed.
 * Returns null if the user is not logged in or refresh failed.
 */
export async function getValidAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const access = cookieStore.get(COOKIE.ACCESS)?.value;
  const refresh = cookieStore.get(COOKIE.REFRESH)?.value;
  const expiresRaw = cookieStore.get(COOKIE.EXPIRES_AT)?.value;
  const expiresAt = expiresRaw ? Number(expiresRaw) : 0;
  const bufferMs = 60_000;
  const needsRefresh =
    !access || !expiresAt || Date.now() >= expiresAt - bufferMs;

  if (!needsRefresh && access) return access;
  if (!refresh) return null;

  const ok = await refreshSessionOnce();
  if (!ok) return null;
  const again = await cookies();
  return again.get(COOKIE.ACCESS)?.value ?? null;
}

/**
 * Server-side Spotify API GET. Uses stored access token (refresh if stale).
 */
function spotifyApiUrl(path: string) {
  if (path.startsWith("http")) return path;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SPOTIFY_API_BASE}${p}`;
}

export async function spotifyGet<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status: number; body: string }> {
  const token = await getValidAccessToken();
  if (!token) {
    return { ok: false, status: 401, body: "Not authenticated" };
  }
  const url = spotifyApiUrl(path);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 401) {
    const ok = await refreshSessionOnce();
    if (!ok) {
      return { ok: false, status: 401, body: "Session expired" };
    }
    const nextToken = await getValidAccessToken();
    if (!nextToken) {
      return { ok: false, status: 401, body: "Session expired" };
    }
    const retry = await fetch(url, {
      headers: { Authorization: `Bearer ${nextToken}` },
      cache: "no-store",
    });
    if (!retry.ok) {
      return { ok: false, status: retry.status, body: await retry.text() };
    }
    return { ok: true, data: (await retry.json()) as T };
  }
  if (!res.ok) {
    return { ok: false, status: res.status, body: await res.text() };
  }
  return { ok: true, data: (await res.json()) as T };
}
