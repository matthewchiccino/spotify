import { NextResponse } from "next/server";
import { runArtistEnrichmentPipeline } from "@/lib/taste-map/enrichPipeline";
import { computeSimilarityAndClusters } from "@/lib/taste-map/similarity";
import { fetchArtistTags } from "@/lib/lastfm/client";
import { spotifyGet } from "@/lib/spotify/server";
import type { SpotifyTopArtistsResponse } from "@/types/spotify";

/**
 * Top artists (Spotify seeds) + Last.fm tag enrichment → normalized cluster rows + summary.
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

  const { artists, summary } = await runArtistEnrichmentPipeline(
    topResult.data,
    fetchArtistTags,
  );

  const similarity = computeSimilarityAndClusters(artists);

  return NextResponse.json({ artists, summary, similarity });
}
