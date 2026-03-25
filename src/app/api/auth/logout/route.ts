import { NextResponse } from "next/server";
import { getAppBaseUrl } from "@/lib/app-url";
import { COOKIE } from "@/lib/spotify/cookies";

/** Clears Spotify token cookies (no server-side session store). */
export async function GET(request: Request) {
  const base = getAppBaseUrl(request);
  const res = NextResponse.redirect(`${base}/?signed_out=1`);
  [COOKIE.ACCESS, COOKIE.REFRESH, COOKIE.EXPIRES_AT, COOKIE.OAUTH_STATE].forEach((name) => {
    res.cookies.delete(name);
  });
  return res;
}
