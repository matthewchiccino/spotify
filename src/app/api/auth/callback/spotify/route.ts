import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSpotifyEnv, SPOTIFY_TOKEN_URL } from "@/lib/spotify/config";
import { getAppBaseUrl } from "@/lib/app-url";
import { COOKIE, tokenCookieOptions } from "@/lib/spotify/cookies";

function basicAuthHeader(): string {
  const { clientId, clientSecret } = getSpotifyEnv();
  const raw = `${clientId}:${clientSecret}`;
  return `Basic ${Buffer.from(raw).toString("base64")}`;
}

type TokenPayload = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

/**
 * OAuth redirect target: exchanges `code` for tokens and sets httpOnly cookies.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const base = getAppBaseUrl(request);

  if (oauthError) {
    return NextResponse.redirect(
      `${base}/?error=${encodeURIComponent(oauthError)}`,
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(COOKIE.OAUTH_STATE)?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(
      `${base}/?error=${encodeURIComponent("invalid_state")}`,
    );
  }

  let env;
  try {
    env = getSpotifyEnv();
  } catch {
    return NextResponse.json(
      { error: "Server missing Spotify configuration" },
      { status: 500 },
    );
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: env.redirectUri,
  });

  const tokenRes = await fetch(SPOTIFY_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuthHeader(),
    },
    body,
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      `${base}/?error=${encodeURIComponent("token_exchange_failed")}`,
    );
  }

  const data = (await tokenRes.json()) as TokenPayload;

  const res = NextResponse.redirect(`${base}/`);
  res.cookies.delete(COOKIE.OAUTH_STATE);

  const expiresAt = Date.now() + data.expires_in * 1000;
  res.cookies.set(
    COOKIE.ACCESS,
    data.access_token,
    tokenCookieOptions(data.expires_in),
  );
  if (data.refresh_token) {
    res.cookies.set(
      COOKIE.REFRESH,
      data.refresh_token,
      tokenCookieOptions(60 * 60 * 24 * 365),
    );
  }
  res.cookies.set(
    COOKIE.EXPIRES_AT,
    String(expiresAt),
    tokenCookieOptions(data.expires_in),
  );

  return res;
}
