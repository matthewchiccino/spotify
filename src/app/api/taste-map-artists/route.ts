import { NextResponse } from "next/server";
import { runArtistEnrichmentPipeline } from "@/lib/taste-map/enrichPipeline";
import { spotifyGet } from "@/lib/spotify/server";
import type { SpotifyArtistFull, SpotifyTopArtistsResponse } from "@/types/spotify";

/**
 * Top artists (seed) + per-id GET /artists/{id} enrichment → normalized cluster rows + summary.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const timeRange = searchParams.get("time_range") ?? "medium_term";
  const limit = searchParams.get("limit") ?? "50";
  const topPath = `/me/top/artists?time_range=${encodeURIComponent(timeRange)}&limit=${encodeURIComponent(limit)}`;

  const topResult = await spotifyGet<SpotifyTopArtistsResponse>(topPath);
  if (!topResult.ok) {
    return NextResponse.json({ error: topResult.body }, { status: topResult.status });
  }

  const { artists, summary } = await runArtistEnrichmentPipeline(topResult.data, async (id) => {
    const path = `/artists/${encodeURIComponent(id)}`;
    const one = await spotifyGet<SpotifyArtistFull>(path);
    return one.ok ? one.data : null;
  });

  return NextResponse.json({ artists, summary });
}
