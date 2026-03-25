import { NextResponse } from "next/server";
import { spotifyGet } from "@/lib/spotify/server";
import type { SpotifyTopArtistsResponse } from "@/types/spotify";

/**
 * Proxies GET /v1/me/top/artists — time_range and limit match Spotify's query params.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const timeRange = searchParams.get("time_range") ?? "medium_term";
  const limit = searchParams.get("limit") ?? "20";
  const path = `/me/top/artists?time_range=${encodeURIComponent(timeRange)}&limit=${encodeURIComponent(limit)}`;

  const result = await spotifyGet<SpotifyTopArtistsResponse>(path);
  if (!result.ok) {
    return NextResponse.json({ error: result.body }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
