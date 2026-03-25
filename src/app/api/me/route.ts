import { NextResponse } from "next/server";
import { spotifyGet } from "@/lib/spotify/server";
import type { SpotifyUser } from "@/types/spotify";

/**
 * Proxies GET https://api.spotify.com/v1/me using the user's httpOnly access token.
 */
export async function GET() {
  const result = await spotifyGet<SpotifyUser>("/me");
  if (!result.ok) {
    return NextResponse.json({ error: result.body }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
