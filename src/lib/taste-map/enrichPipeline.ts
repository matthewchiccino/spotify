/**
 * Taste-map pipeline: seeds from Spotify /me/top/artists, enriched with
 * Last.fm tags for genre bucketing and future similarity computation.
 */

import type { SpotifyArtist } from "@/types/spotify";
import type { LastFmTag } from "@/lib/lastfm/client";
import { stableHash } from "./mockLayout";
import type { ArtistTag, NormalizedTasteArtist, TasteMapEnrichmentSummary } from "./types";

/** Ordered rules: first match wins. Keywords are checked as substrings on lowercased tag names. */
const BROAD_BUCKET_RULES: { keywords: string[]; bucket: string }[] = [
  { keywords: ["hip hop", "hip-hop", "rap", "trap"], bucket: "hip-hop" },
  { keywords: ["r&b", "rnb", "neo soul", "soul"], bucket: "rnb-soul" },
  { keywords: ["indie", "alternative", "bedroom pop"], bucket: "indie-alt" },
  { keywords: ["post-punk", "garage rock", "rock"], bucket: "rock" },
  { keywords: ["shoegaze", "dream pop", "slowcore"], bucket: "dream-pop-shoegaze" },
  { keywords: ["electronic", "house", "techno", "ambient", "edm"], bucket: "electronic" },
  { keywords: ["jazz"], bucket: "jazz" },
  { keywords: ["pop"], bucket: "pop" },
  { keywords: ["country"], bucket: "country" },
  { keywords: ["metal", "hardcore"], bucket: "metal" },
  { keywords: ["latin", "reggaeton"], bucket: "latin" },
];

function broadBucketFromTags(tags: ArtistTag[]): string {
  if (!tags.length) return "other";
  for (const tag of tags) {
    const low = tag.name.toLowerCase();
    for (const rule of BROAD_BUCKET_RULES) {
      for (const kw of rule.keywords) {
        if (low.includes(kw)) return rule.bucket;
      }
    }
  }
  return "other";
}

function readString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function readNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Safely read GET /v1/me/top/artists JSON.
 * Accepts either `{ items: [...] }` or a raw array (for tests).
 */
export function parseTopArtistsResponse(raw: unknown): SpotifyArtist[] {
  let items: unknown = undefined;
  if (raw && typeof raw === "object" && "items" in raw) {
    items = (raw as { items?: unknown }).items;
  } else if (Array.isArray(raw)) {
    items = raw;
  }
  if (!Array.isArray(items)) return [];

  const out: SpotifyArtist[] = [];
  for (const el of items) {
    if (!el || typeof el !== "object") continue;
    const o = el as Record<string, unknown>;
    const id = readString(o.id);
    const name = readString(o.name);
    if (!id || !name) continue;

    const artist: SpotifyArtist = { id, name };
    const href = readString(o.href);
    if (href) artist.href = href;

    const ext = o.external_urls;
    if (ext && typeof ext === "object") {
      const sp = readString((ext as Record<string, unknown>).spotify);
      if (sp) artist.external_urls = { spotify: sp };
    }

    if (Array.isArray(o.images)) {
      artist.images = o.images.filter(
        (im): im is { url: string; height?: number | null; width?: number | null } =>
          !!im && typeof im === "object" && typeof (im as { url?: unknown }).url === "string",
      ) as SpotifyArtist["images"];
    }

    if (Array.isArray(o.genres)) {
      artist.genres = o.genres.filter((g): g is string => typeof g === "string");
    }

    const pop = readNumber(o.popularity);
    if (pop !== null) artist.popularity = pop;

    out.push(artist);
  }
  return out;
}

function clusterKeyFor(
  broadBucket: string,
  tags: ArtistTag[],
  primaryTag: string | null,
  artistId: string,
): string {
  if (!tags.length) {
    const slot = stableHash(artistId, 0) % 4;
    return `fallback::${slot}`;
  }
  const tail =
    primaryTag && primaryTag.trim().length > 0 ? primaryTag.trim().toLowerCase() : "unclassified";
  return `${broadBucket}::${tail}`;
}

function normalizeOne(
  seed: SpotifyArtist,
  tags: LastFmTag[],
): NormalizedTasteArtist {
  const spotifyUrl = readString(seed.external_urls?.spotify) ?? null;
  const imageUrl = readString(seed.images?.[0]?.url) ?? null;

  const sortedTags: ArtistTag[] = [...tags].sort((a, b) => b.count - a.count);
  const primaryTag = sortedTags.length > 0 ? sortedTags[0]!.name : null;
  const broadBucket = broadBucketFromTags(sortedTags);
  const clusterKey = clusterKeyFor(broadBucket, sortedTags, primaryTag, seed.id);

  const genres = seed.genres ?? [];
  const popularity =
    typeof seed.popularity === "number" && Number.isFinite(seed.popularity) ? seed.popularity : null;

  return {
    id: seed.id,
    name: seed.name,
    spotifyUrl,
    imageUrl,
    genres,
    popularity,
    tags: sortedTags,
    primaryTag,
    broadBucket,
    clusterKey,
  };
}

function buildSummary(artists: NormalizedTasteArtist[], enrichedCount: number): TasteMapEnrichmentSummary {
  const bucketCounts: Record<string, number> = {};
  let artistsWithTags = 0;
  let artistsUsingFallbackCluster = 0;

  for (const a of artists) {
    bucketCounts[a.broadBucket] = (bucketCounts[a.broadBucket] ?? 0) + 1;
    if (a.tags.length > 0) artistsWithTags += 1;
    if (a.clusterKey.startsWith("fallback::")) artistsUsingFallbackCluster += 1;
  }

  return {
    totalArtists: artists.length,
    enrichedArtists: enrichedCount,
    artistsWithTags,
    artistsUsingFallbackCluster,
    bucketCounts,
  };
}

const ENRICH_CONCURRENCY = 5;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) break;
      results[i] = await fn(items[i]!, i);
    }
  }

  const workers = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

/**
 * Enrich Spotify top artists with Last.fm tags.
 * Caller supplies the tag-fetch function so tests can stub it.
 */
export async function runArtistEnrichmentPipeline(
  topArtistsPayload: unknown,
  fetchTags: (artistName: string) => Promise<LastFmTag[]>,
): Promise<{ artists: NormalizedTasteArtist[]; summary: TasteMapEnrichmentSummary }> {
  const seeds = parseTopArtistsResponse(topArtistsPayload);
  if (seeds.length === 0) {
    return { artists: [], summary: buildSummary([], 0) };
  }

  const results = await mapWithConcurrency(seeds, ENRICH_CONCURRENCY, async (seed) => {
    let tags: LastFmTag[];
    try {
      tags = await fetchTags(seed.name);
    } catch {
      tags = [];
    }
    return { seed, tags, enrichOk: tags.length > 0 };
  });

  let enrichedCount = 0;
  const artists: NormalizedTasteArtist[] = [];

  for (const { seed, tags, enrichOk } of results) {
    if (enrichOk) enrichedCount += 1;
    artists.push(normalizeOne(seed, tags));
  }

  return { artists, summary: buildSummary(artists, enrichedCount) };
}
